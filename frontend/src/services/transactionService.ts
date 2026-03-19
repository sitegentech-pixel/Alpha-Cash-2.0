import { supabase } from '@/lib/supabase';

const API_URL = '/api';

export interface Transaction {
    id: string;
    date: string;
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' | 'INTERNAL_TRANSFER';
    category?: string;
    counterparty_name?: string;
    is_internal_transfer?: boolean;
    is_ignored?: boolean;
    category_override?: string;
    paired_with?: string;
    account_name?: string;
    bank?: string;
    beneficiary_id?: string;
    beneficiary_default_category?: string;
    effective_category?: string;
}

export interface DashboardSummary {
    totalCredits: number;
    totalDebits: number;
    balance: number;
    previousBalance: number; // Saldo acumulado de meses anteriores
    accounts: {
        name: string;
        bankType: 'nubank' | 'picpay';
        balance: number;
        credits: number;
        debits: number;
    }[];
}

/**
 * Utility to format Date to YYYY-MM-DD in local time
 */
const formatDate = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

export const TransactionService = {
    /**
     * Busca transações do mês selecionado
     */
    async getTransactions(date: Date): Promise<Transaction[]> {
        const start = formatDate(new Date(date.getFullYear(), date.getMonth(), 1));
        const end = formatDate(new Date(date.getFullYear(), date.getMonth() + 1, 0));

        const { data, error } = await supabase
            .from('transactions')
            .select(`
        *,
        is_internal_transfer,
        accounts (name),
        beneficiaries (default_category)
      `)
            .gte('date', start)
            .lte('date', end)
            .order('date', { ascending: false });

        if (error) throw error;

        return data.map(t => {
            const beneficiaryDefault = (t.beneficiaries as any)?.default_category;
            const effectiveCategory = t.category_override || beneficiaryDefault || t.category || 'Outros';

            return {
                ...t,
                account_name: t.accounts?.name,
                beneficiary_default_category: beneficiaryDefault,
                effective_category: effectiveCategory,
                // Override the displayed category with the effective one
                category: effectiveCategory
            };
        });
    },

    /**
     * Busca resumo consolidado e por conta
     */
    async getDashboardSummary(date: Date): Promise<DashboardSummary> {
        const start = formatDate(new Date(date.getFullYear(), date.getMonth(), 1));
        const end = formatDate(new Date(date.getFullYear(), date.getMonth() + 1, 0));

        // Buscar transações do período atual
        const { data: transactions, error } = await supabase
            .from('transactions')
            .select('amount, type, account_id, date, is_internal_transfer, paired_with, accounts(name)')
            .gte('date', start)
            .lte('date', end);

        if (error) throw error;

        // Buscar saldo anterior (todas as transações ANTES do mês atual)
        const { data: previousTransactions } = await supabase
            .from('transactions')
            .select('amount, type')
            .lt('date', start);

        // Calcular saldo anterior
        let previousBalance = 0;
        if (previousTransactions) {
            previousTransactions.forEach((t: any) => {
                // Excluir transferências internas do cálculo
                if (t.is_internal_transfer) return;
                if (t.type === 'INTERNAL_TRANSFER' as any) return;

                const amount = Number(t.amount);
                if (t.type === 'CREDIT') {
                    previousBalance += amount;
                } else if (t.type === 'DEBIT') {
                    previousBalance -= amount;
                }
            });
        }

        let totalCredits = 0;
        let totalDebits = 0;
        const accountMap: Record<string, any> = {};

        transactions.forEach(t => {
            // Excluir transferências internas dos totais
            if (t.is_internal_transfer) return;
            if (t.type === 'INTERNAL_TRANSFER' as any) return;

            const isCredit = t.type === 'CREDIT';
            const amount = Number(t.amount);

            if (isCredit) totalCredits += amount;
            else totalDebits += amount;

            if (!accountMap[t.account_id]) {
                const name = (t.accounts as any)?.name || 'Desconhecida';
                accountMap[t.account_id] = {
                    name,
                    bankType: name.toLowerCase().includes('nubank') ? 'nubank' : 'picpay',
                    balance: 0,
                    credits: 0,
                    debits: 0
                };
            }

            if (isCredit) {
                accountMap[t.account_id].credits += amount;
                accountMap[t.account_id].balance += amount;
            } else {
                accountMap[t.account_id].debits += amount;
                accountMap[t.account_id].balance -= amount;
            }
        });

        return {
            totalCredits,
            totalDebits,
            balance: previousBalance + totalCredits - totalDebits, // Saldo com continuidade
            previousBalance, // Novo campo para exibir no dashboard
            accounts: Object.values(accountMap)
        };
    },

    /**
     * Upload de arquivo e persistência automática
     */
    async importFile(file: File): Promise<any> {
        const formData = new FormData();
        formData.append('file', file);

        // 1. Upload para o backend para fazer o parse
        const importRes = await fetch(`${API_URL}/import`, {
            method: 'POST',
            body: formData,
        });

        if (!importRes.ok) {
            const err = await importRes.json();
            throw new Error(err.error || 'Erro no processamento do arquivo');
        }

        const { preview, total } = await importRes.json();

        // 2. Confirmar as transações automaticamente
        const account_name = file.name.toLowerCase().includes('nu') ? 'Nubank' : 'PicPay';

        const { data: { session } } = await supabase.auth.getSession();

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };

        if (session?.access_token) {
            headers['Authorization'] = `Bearer ${session.access_token}`;
        }

        const confirmRes = await fetch(`${API_URL}/transactions/confirm`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                account_name,
                transactions: preview
            }),
        });

        if (!confirmRes.ok) {
            const err = await confirmRes.json();
            throw new Error(err.error || 'Erro ao salvar transações');
        }

        return await confirmRes.json();
    },

    /**
     * Calcula a evolução do saldo dia a dia
     */
    calculateDailyBalanceEvolution(transactions: Transaction[], initialBalance: number, daysInMonth: number, year: number, month: number) {
        const evolution: any[] = [];
        let currentBalance = initialBalance;

        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

            const dayTransactions = transactions.filter(t => t.date === dateStr && !t.is_internal_transfer);

            const revenue = dayTransactions
                .filter(t => t.type === 'CREDIT' || t.type === 'ADJUSTMENT' as any)
                .reduce((sum, t) => sum + Number(t.amount), 0);

            const expenses = dayTransactions
                .filter(t => t.type === 'DEBIT')
                .reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);

            currentBalance += (revenue - expenses);

            evolution.push({
                date: dateStr,
                balance: currentBalance,
                revenue,
                expenses
            });
        }

        return evolution;
    },

    /**
     * Agrupa transações por categoria para o gráfico de rosca
     */
    calculateCategoryDistribution(transactions: Transaction[], type: 'CREDIT' | 'DEBIT' = 'DEBIT') {
        const categoryMap: Record<string, { value: number; count: number }> = {};

        transactions.forEach(t => {
            if (t.is_internal_transfer) return;
            if (t.type !== type) return;

            const category = t.category || 'Outros';
            const amount = Math.abs(Number(t.amount));

            if (!categoryMap[category]) {
                categoryMap[category] = { value: 0, count: 0 };
            }

            categoryMap[category].value += amount;
            categoryMap[category].count += 1;
        });

        return Object.entries(categoryMap)
            .map(([name, data]) => ({
                name,
                value: data.value,
                transactions: data.count,
                color: '#6366f1' // Será sobrescrito no componente
            }))
            .sort((a, b) => b.value - a.value);
    }
};
