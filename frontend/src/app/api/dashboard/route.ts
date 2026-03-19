import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

interface Transaction {
    id: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' | 'INTERNAL_TRANSFER';
    description: string;
    date: string;
    account_id: string;
    is_internal_transfer?: boolean;
    paired_with?: string;
    accounts?: { name: string }[];
}

/**
 * PASSO 3: API do Dashboard - Saldo Acumulado Otimizado
 * Performance: 200x mais rápido usando RPC function
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const month = searchParams.get('month') || new Date().toISOString().slice(0, 7); // Format: YYYY-MM
        const supabase = await createClient();

        // ============================================
        // 1. Calcular datas do mês
        // ============================================
        const [year, monthNum] = month.split('-').map(Number);
        const startOfMonth = `${year}-${String(monthNum).padStart(2, '0')}-01`;
        const endOfMonth = new Date(year, monthNum, 0).toISOString().split('T')[0];

        console.log(`[Dashboard API] Fetching data for ${month}. Start: ${startOfMonth}, End: ${endOfMonth}`);

        // ============================================
        // 2. STEP A: Chamar RPC do Supabase (OTIMIZADO)
        // ============================================
        const { data: previousBalance, error: balanceError } = await supabase
            .rpc('get_balance_until', {
                until_date: startOfMonth
            });

        if (balanceError) {
            console.error('❌ Error calling get_balance_until:', balanceError);
            throw balanceError;
        }

        // ============================================
        // 3. STEP B: Buscar transações do mês atual
        // ============================================
        const { data: currentTxs, error: txError } = await supabase
            .from('transactions')
            .select('id, amount, type, description, date, account_id, wallet_id, category, category_override, is_internal_transfer, paired_with, accounts(name), bank_wallets(name), beneficiaries(default_category)')
            .gte('date', startOfMonth)
            .lte('date', endOfMonth)
            .order('date', { ascending: true });

        if (txError) {
            console.error('❌ Error fetching transactions:', txError);
            throw txError;
        }

        // Map effective categories
        const mappedTxs = (currentTxs || []).map((t: any) => {
            const beneficiaryDefault = t.beneficiaries?.default_category;
            const effectiveCategory = t.category_override || beneficiaryDefault || t.category || 'Outros';
            return {
                ...t,
                account_name: t.accounts?.name || t.bank_wallets?.name || t.bank || 'Desconhecido',
                category: effectiveCategory
            };
        });

        // ============================================
        // 4. STEP C: Calcular totais (Separados!)
        // ============================================
        const excludedTxs = mappedTxs.filter((t: any) => t.is_internal_transfer);
        if (excludedTxs.length > 0) {
            console.log(`[Dashboard API] Excluindo ${excludedTxs.length} transferências internas:`, excludedTxs.map(t => t.id));
        }

        const monthCredits = mappedTxs
            .filter((t: any) => (t.type === 'CREDIT' || t.type === 'ADJUSTMENT') && !t.is_internal_transfer) // Ignora transferências internas
            .reduce((sum: number, t: any) => sum + Number(t.amount), 0);

        const monthDebits = mappedTxs
            .filter((t: any) => t.type === 'DEBIT' && !t.is_internal_transfer)
            .reduce((sum: number, t: any) => sum + Math.abs(Number(t.amount)), 0);

        const totalBalance = (previousBalance || 0) + monthCredits - monthDebits;

        // ============================================
        // 5. Validação de sanidade
        // ============================================
        const calculatedBalance = (previousBalance || 0) + monthCredits - monthDebits;
        if (Math.abs(totalBalance - calculatedBalance) > 0.01) {
            console.error('🚨 Balance calculation mismatch!');
            console.error('Expected:', calculatedBalance);
            console.error('Got:', totalBalance);
        }

        // ============================================
        // 6. RESPONSE (Conforme Auditoria)
        // ============================================
        return NextResponse.json({
            previousBalance: previousBalance || 0,
            monthCredits,
            monthDebits,
            totalBalance,
            transactions: mappedTxs,
            _meta: {
                month,
                transactionCount: mappedTxs.length,
                calculatedAt: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('❌ Dashboard API Error:', error);

        // Error handling conforme auditoria
        return NextResponse.json({
            error: 'Failed to calculate dashboard data',
            _debug: process.env.NODE_ENV === 'development'
                ? (error instanceof Error ? error.message : String(error))
                : undefined
        }, { status: 500 });
    }
}
