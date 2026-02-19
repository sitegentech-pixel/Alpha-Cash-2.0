/**
 * Surplus Calculator - Calcula "Sobras do Mês"
 * Conforme especificação .grav: Receitas Reais - Despesas Reais
 * Exclui transferências internas do cálculo
 * 
 * @author Alpha Cash Team
 * @version 2.0
 */

import { ParsedTransaction } from './transfer-matcher';

export interface MonthlySurplus {
    month: string;
    totalRevenue: number;
    totalExpenses: number;
    surplus: number;
    internalTransfersCount: number;
    internalTransfersTotal: number;
    transactions: {
        revenues: ParsedTransaction[];
        expenses: ParsedTransaction[];
        internalTransfers: ParsedTransaction[];
    };
}

export class SurplusCalculator {
    /**
     * Calcula sobras do mês (Receitas Reais - Despesas Reais)
     * Conforme .grav: transferências internas NÃO devem afetar as sobras
     */
    public calculateMonthlySurplus(
        transactions: ParsedTransaction[],
        month: string
    ): MonthlySurplus {
        console.log(`[SurplusCalculator] Calculating surplus for ${month}`);

        // Filtrar transações do mês
        const monthTransactions = transactions.filter(t => t.month === month);
        console.log(`[SurplusCalculator] Total transactions in month: ${monthTransactions.length}`);

        // Separar por tipo, EXCLUINDO transferências internas
        const revenues = monthTransactions.filter(
            t => t.type === 'CREDIT' && !t.is_internal_transfer
        );

        const expenses = monthTransactions.filter(
            t => t.type === 'DEBIT' && !t.is_internal_transfer
        );

        const internalTransfers = monthTransactions.filter(
            t => t.is_internal_transfer === true
        );

        console.log(`[SurplusCalculator] Revenues: ${revenues.length}`);
        console.log(`[SurplusCalculator] Expenses: ${expenses.length}`);
        console.log(`[SurplusCalculator] Internal Transfers: ${internalTransfers.length}`);

        // Calcular totais
        const totalRevenue = revenues.reduce(
            (sum, t) => sum + Math.abs(t.amount),
            0
        );

        const totalExpenses = expenses.reduce(
            (sum, t) => sum + Math.abs(t.amount),
            0
        );

        // Fórmula do .grav: Sobras = Receitas Reais - Despesas Reais
        const surplus = totalRevenue - totalExpenses;

        // Contar transferências (cada par conta como 1, então dividimos o total de transações internas por 2,
        // ou contamos apenas um lado se estivermos garantindo pares. Mas como transações avulsas podem ser marcadas,
        // o ideal seria pares. Aqui simplificamos assumindo que se 'is_internal_transfer' é true, ela não conta).

        // Vamos contar quantos pares:
        const internalTransfersCount = internalTransfers.length / 2;

        // Valor total transferido (contar só débitos para não duplicar e ter o volume financeiro)
        const internalTransfersTotal = internalTransfers
            .filter(t => t.type === 'DEBIT')
            .reduce((sum, t) => sum + Math.abs(t.amount), 0);

        console.log(`[SurplusCalculator] Total Revenue: ${totalRevenue}`);
        console.log(`[SurplusCalculator] Total Expenses: ${totalExpenses}`);
        console.log(`[SurplusCalculator] Surplus: ${surplus}`);
        console.log(`[SurplusCalculator] Internal Transfers: ${internalTransfersCount} (${internalTransfersTotal})`);

        return {
            month,
            totalRevenue,
            totalExpenses,
            surplus,
            internalTransfersCount,
            internalTransfersTotal,
            transactions: {
                revenues,
                expenses,
                internalTransfers
            }
        };
    }

    /**
     * Calcula sobras de múltiplos meses
     */
    public calculateMultipleMonths(
        transactions: ParsedTransaction[],
        months: string[]
    ): MonthlySurplus[] {
        return months.map(month => this.calculateMonthlySurplus(transactions, month));
    }

    /**
     * Gera relatório textual conforme .grav
     * Formato: Receitas, Despesas, Sobras + Nota sobre transferências
     */
    public generateReport(surplus: MonthlySurplus): string {
        const lines: string[] = [];

        lines.push(`\n═══════════════════════════════════════`);
        lines.push(`   RELATÓRIO: ${this.formatMonth(surplus.month)}`);
        lines.push(`═══════════════════════════════════════\n`);

        lines.push(`💰 RECEITAS REAIS:  ${this.formatCurrency(surplus.totalRevenue)}`);
        lines.push(`💸 DESPESAS REAIS:  ${this.formatCurrency(surplus.totalExpenses)}`);
        lines.push(`───────────────────────────────────────`);

        const surplusFormatted = this.formatCurrency(Math.abs(surplus.surplus));
        const surplusSymbol = surplus.surplus >= 0 ? '✨' : '⚠️';
        const surplusLabel = surplus.surplus >= 0 ? 'SOBRAS DO MÊS' : 'DÉFICIT DO MÊS';

        lines.push(`${surplusSymbol} ${surplusLabel}: ${surplusFormatted}`);

        // Nota sobre transferências (conforme .grav)
        if (surplus.internalTransfersCount > 0) {
            lines.push(`\n📝 NOTA:`);
            lines.push(`   Transferência${surplus.internalTransfersCount > 1 ? 's' : ''} interna${surplus.internalTransfersCount > 1 ? 's' : ''} de ${this.formatCurrency(surplus.internalTransfersTotal)}`);
            lines.push(`   entre PicPay e Nubank identificada${surplus.internalTransfersCount > 1 ? 's' : ''} e desconsiderada${surplus.internalTransfersCount > 1 ? 's' : ''}`);
            lines.push(`   do cálculo de receita.`);
        }

        lines.push(`\n═══════════════════════════════════════\n`);

        return lines.join('\n');
    }

    /**
     * Gera resumo consolidado de vários meses
     */
    public generateConsolidatedReport(surpluses: MonthlySurplus[]): string {
        const lines: string[] = [];

        lines.push(`\n═══════════════════════════════════════`);
        lines.push(`       RELATÓRIO CONSOLIDADO`);
        lines.push(`═══════════════════════════════════════\n`);

        let totalRevenue = 0;
        let totalExpenses = 0;
        let totalSurplus = 0;
        let totalTransfers = 0;

        surpluses.forEach(surplus => {
            lines.push(`${this.formatMonth(surplus.month)}:`);
            lines.push(`  Receitas:  ${this.formatCurrency(surplus.totalRevenue)}`);
            lines.push(`  Despesas:  ${this.formatCurrency(surplus.totalExpenses)}`);
            lines.push(`  Sobras:    ${this.formatCurrency(surplus.surplus)}`);
            lines.push('');

            totalRevenue += surplus.totalRevenue;
            totalExpenses += surplus.totalExpenses;
            totalSurplus += surplus.surplus;
            totalTransfers += surplus.internalTransfersCount;
        });

        lines.push(`───────────────────────────────────────`);
        lines.push(`TOTAIS DO PERÍODO:`);
        lines.push(`  Receitas:  ${this.formatCurrency(totalRevenue)}`);
        lines.push(`  Despesas:  ${this.formatCurrency(totalExpenses)}`);
        lines.push(`  Sobras:    ${this.formatCurrency(totalSurplus)}`);

        if (totalTransfers > 0) {
            lines.push(`\n  Transferências internas: ${totalTransfers}`);
        }

        lines.push(`\n═══════════════════════════════════════\n`);

        return lines.join('\n');
    }

    /**
     * Valida integridade do cálculo
     */
    public validateCalculation(surplus: MonthlySurplus): {
        isValid: boolean;
        errors: string[];
    } {
        const errors: string[] = [];

        // Verificar valores negativos onde não deveriam estar
        if (surplus.totalRevenue < 0) {
            errors.push('Total de receitas não pode ser negativo');
        }

        if (surplus.totalExpenses < 0) {
            errors.push('Total de despesas não pode ser negativo');
        }

        // Verificar se sobras batem com a fórmula
        const calculatedSurplus = surplus.totalRevenue - surplus.totalExpenses;
        const diff = Math.abs(calculatedSurplus - surplus.surplus);

        if (diff > 0.01) {
            errors.push(`Discrepância no cálculo de sobras: ${diff}`);
        }

        // Verificar se transferências são pares
        // Nota: Como 'internalTransfers' na interface é um array de transações, podemos checar se é par.
        if (surplus.transactions.internalTransfers.length % 2 !== 0) {
            errors.push('Número ímpar de transferências internas (deve ser par)');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    /**
     * Exporta dados para CSV
     */
    public exportToCSV(surplus: MonthlySurplus): string {
        const lines: string[] = [];

        // Header
        lines.push('Data,Descrição,Tipo,Valor,Banco,Categoria');

        // Receitas
        surplus.transactions.revenues.forEach(t => {
            lines.push(
                `${t.date},"${t.description}",Receita,${t.amount},${t.bank},"${t.category || 'Outros'}"`
            );
        });

        // Despesas
        surplus.transactions.expenses.forEach(t => {
            lines.push(
                `${t.date},"${t.description}",Despesa,${t.amount},${t.bank},"${t.category || 'Outros'}"`
            );
        });

        // Transferências (marcadas)
        surplus.transactions.internalTransfers.forEach(t => {
            lines.push(
                `${t.date},"${t.description}",Transferência Interna,${t.amount},${t.bank},"Transferência Interna"`
            );
        });

        return lines.join('\n');
    }

    private formatCurrency(value: number): string {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(value);
    }

    private formatMonth(month: string): string {
        const [year, monthNum] = month.split('-');
        const monthNames = [
            'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
            'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
        ];
        return `${monthNames[parseInt(monthNum) - 1]} de ${year}`;
    }
}

// Singleton
export const surplusCalculator = new SurplusCalculator();
