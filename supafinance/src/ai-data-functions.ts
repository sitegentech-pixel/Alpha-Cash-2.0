import { supabaseAdmin as supabase } from './supabase';

// ============================================================
// INTERFACES
// ============================================================

export interface AnomalyResult {
    type: string;
    category: string;
    current: number;
    average: number;
    deviation: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface HealthScore {
    score: number; // 0–100
    label: string;
    factors: {
        surplusRatio: number;
        anomalyCount: number;
        hasRevenue: boolean;
    };
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Agrega transações por mês
 */
function aggregateByMonth(transactions: any[]) {
    const byMonth: Record<string, any> = {};

    transactions?.forEach(t => {
        const month = t.date.substring(0, 7); // "2025-01"

        if (!byMonth[month]) {
            byMonth[month] = { revenue: 0, expenses: 0, balance: 0, count: 0 };
        }

        if (t.type === 'CREDIT' && !t.is_internal_transfer) {
            byMonth[month].revenue += t.amount;
        } else if (t.type === 'DEBIT' && !t.is_internal_transfer) {
            byMonth[month].expenses += Math.abs(t.amount);
        }

        byMonth[month].count++;
        byMonth[month].balance = byMonth[month].revenue - byMonth[month].expenses;
    });

    return byMonth;
}

/**
 * Agrega transações por categoria
 */
function aggregateByCategory(transactions: any[]) {
    const byCategory: Record<string, number> = {};

    transactions
        ?.filter(t => t.type === 'DEBIT' && !t.is_internal_transfer)
        .forEach(t => {
            const category = t.category || 'Outros';
            byCategory[category] = (byCategory[category] || 0) + Math.abs(t.amount);
        });

    return byCategory;
}

/**
 * Calcula desvio padrão de um array de números
 */
function calcStdDev(values: number[]): number {
    if (values.length < 2) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
}

/**
 * Detecta anomalias comparando gasto atual por categoria com média histórica
 */
function detectAnomalies(currentTransactions: any[], allTransactions: any[]): AnomalyResult[] {
    if (!currentTransactions.length || !allTransactions.length) return [];

    const currentByCategory = aggregateByCategory(currentTransactions);

    // Agrupar histórico por mês/categoria para calcular médias
    const byMonthCategory: Record<string, Record<string, number>> = {};
    allTransactions
        .filter(t => t.type === 'DEBIT' && !t.is_internal_transfer)
        .forEach(t => {
            const month = t.date.substring(0, 7);
            const cat = t.category || 'Outros';
            if (!byMonthCategory[month]) byMonthCategory[month] = {};
            byMonthCategory[month][cat] = (byMonthCategory[month][cat] || 0) + Math.abs(t.amount);
        });

    const months = Object.keys(byMonthCategory);
    if (months.length < 2) return [];

    const anomalies: AnomalyResult[] = [];

    Object.entries(currentByCategory).forEach(([category, currentAmount]) => {
        const historicalValues = months
            .map(m => byMonthCategory[m][category] || 0)
            .filter(v => v > 0);

        if (historicalValues.length < 2) return;

        const avg = historicalValues.reduce((a, b) => a + b, 0) / historicalValues.length;
        const stdDev = calcStdDev(historicalValues);

        if (stdDev === 0 || currentAmount <= avg) return;

        const zScore = (currentAmount - avg) / stdDev;

        if (zScore < 1) return; // Não é anomalia relevante

        let severity: AnomalyResult['severity'] = 'low';
        if (zScore > 3) severity = 'critical';
        else if (zScore > 2) severity = 'high';
        else if (zScore > 1.5) severity = 'medium';

        anomalies.push({
            type: 'high_spending',
            category,
            current: currentAmount,
            average: avg,
            deviation: ((currentAmount - avg) / avg * 100).toFixed(0),
            severity,
        });
    });

    return anomalies.sort((a, b) => b.current - a.current);
}

/**
 * Calcula score de saúde financeira (0–100)
 */
function calculateHealthScore(
    totalRevenue: number,
    totalExpenses: number,
    anomalies: AnomalyResult[]
): HealthScore {
    if (totalRevenue === 0) {
        return { score: 0, label: 'Sem dados', factors: { surplusRatio: 0, anomalyCount: 0, hasRevenue: false } };
    }

    // Componente 1: Superávit (50 pts)
    const surplus = totalRevenue - totalExpenses;
    const surplusRatio = surplus / totalRevenue;
    const surplusScore = Math.max(0, Math.min(50, surplusRatio * 100));

    // Componente 2: Anomalias (30 pts)
    const anomalyPenalty = Math.min(30, anomalies.reduce((sum, a) => {
        const weights = { critical: 15, high: 10, medium: 5, low: 2 };
        return sum + weights[a.severity];
    }, 0));
    const anomalyScore = 30 - anomalyPenalty;

    // Componente 3: Relação gastos/receita (20 pts)
    const expenseRatio = totalExpenses / totalRevenue;
    const ratioScore = expenseRatio < 0.5 ? 20 : expenseRatio < 0.7 ? 15 : expenseRatio < 0.9 ? 10 : expenseRatio < 1 ? 5 : 0;

    const score = Math.round(surplusScore + anomalyScore + ratioScore);

    const label = score >= 80 ? 'Excelente' : score >= 60 ? 'Bom' : score >= 40 ? 'Regular' : score >= 20 ? 'Atenção' : 'Crítico';

    return {
        score,
        label,
        factors: { surplusRatio, anomalyCount: anomalies.length, hasRevenue: true }
    };
}

/**
 * Gera uma frase narrativa descritiva do período
 */
function generateNarrative(currentByCategory: Record<string, number>, previousByCategory: Record<string, number>): string {
    if (!Object.keys(currentByCategory).length) return 'Nenhuma transação no período.';

    const changes: string[] = [];

    Object.entries(currentByCategory).forEach(([cat, current]) => {
        const prev = previousByCategory[cat];
        if (!prev || prev === 0) return;
        const delta = ((current - prev) / prev) * 100;
        if (Math.abs(delta) >= 15) {
            changes.push(`${delta > 0 ? 'aumento' : 'queda'} de ${Math.abs(delta).toFixed(0)}% em ${cat}`);
        }
    });

    if (!changes.length) return 'Período estável, sem variações significativas nas categorias principais.';
    return `Período com ${changes.slice(0, 3).join(', ')}.`;
}

/**
 * Comprime transações para resumo eficiente — economiza 60–70% de tokens
 */
function compressTransactions(transactions: any[]) {
    const debits = transactions.filter(t => t.type === 'DEBIT' && !t.is_internal_transfer);
    const credits = transactions.filter(t => t.type === 'CREDIT' && !t.is_internal_transfer);

    const topExpenses = debits
        .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
        .slice(0, 10)
        .map(t => ({
            date: t.date,
            description: t.description.substring(0, 40),
            amount: Math.abs(Number(t.amount)),
            category: t.category || 'Outros',
        }));

    const byCategory = aggregateByCategory(transactions);
    const byMonth = aggregateByMonth(transactions);

    const totalRevenue = credits.reduce((s, t) => s + Number(t.amount), 0);
    const totalExpenses = debits.reduce((s, t) => s + Math.abs(Number(t.amount)), 0);

    const expenseAmounts = debits.map(t => Math.abs(Number(t.amount)));
    const avgExpense = expenseAmounts.length
        ? expenseAmounts.reduce((a, b) => a + b, 0) / expenseAmounts.length
        : 0;

    return {
        stats: {
            total_transactions: transactions.length,
            total_revenue: totalRevenue,
            total_expenses: totalExpenses,
            balance: totalRevenue - totalExpenses,
            avg_expense: avgExpense,
        },
        top_expenses: topExpenses,
        by_category: byCategory,
        by_month: byMonth,
    };
}

// ============================================================
// PUBLIC FUNCTIONS
// ============================================================

/**
 * Busca TODAS as transações do histórico completo do usuário
 */
export async function getAllTransactions(userId: string) {
    const { data: transactions, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: true });

    if (error) throw error;

    const compressed = compressTransactions(transactions || []);

    return {
        total_transactions: transactions?.length || 0,
        date_range: {
            first: transactions?.[0]?.date,
            last: transactions?.[transactions.length - 1]?.date,
        },
        summary: compressed,
    };
}

/**
 * Busca transações de período específico com análise enriquecida
 */
export async function getTransactionsByPeriod(
    userId: string,
    startDate: string,
    endDate: string,
    groupBy?: string
) {
    // Buscar período solicitado
    const { data: transactions, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: true });

    if (error) throw error;

    // Buscar histórico completo p/ comparação e anomalias
    const { data: allTransactions } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: true });

    const compressed = compressTransactions(transactions || []);
    const anomalies = detectAnomalies(transactions || [], allTransactions || []);
    const healthScore = calculateHealthScore(
        compressed.stats.total_revenue,
        compressed.stats.total_expenses,
        anomalies
    );

    // Categoria do mês anterior para narrativa
    const prevStartDate = new Date(startDate);
    prevStartDate.setMonth(prevStartDate.getMonth() - 1);
    const prevEndDate = new Date(endDate);
    prevEndDate.setMonth(prevEndDate.getMonth() - 1);

    const { data: prevTransactions } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', prevStartDate.toISOString().split('T')[0])
        .lte('date', prevEndDate.toISOString().split('T')[0]);

    const prevByCategory = aggregateByCategory(prevTransactions || []);
    const narrative = generateNarrative(compressed.by_category, prevByCategory);

    let grouped = {};
    if (groupBy === 'month') grouped = compressed.by_month;
    else if (groupBy === 'category') grouped = compressed.by_category;

    return {
        period: { start: startDate, end: endDate },
        total_transactions: transactions?.length || 0,
        summary: compressed,
        grouped,
        anomalies: anomalies.slice(0, 5),
        health_score: healthScore,
        narrative,
    };
}

/**
 * Busca maiores gastos
 */
export async function getTopExpenses(
    userId: string,
    limit: number = 10,
    period?: string
) {
    let query = supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .eq('type', 'DEBIT')
        .order('amount', { ascending: true })
        .limit(limit);

    if (period) {
        query = query.like('date', `${period}%`);
    }

    const { data: topExpenses, error } = await query;

    if (error) throw error;

    return {
        top_expenses: (topExpenses || []).map(t => ({
            date: t.date,
            description: t.description.substring(0, 50),
            amount: Math.abs(Number(t.amount)),
            category: t.category || 'Outros',
        })),
    };
}

/**
 * Busca resumo mensal com health score e anomalias
 */
export async function getMonthlySummary(userId: string, year?: number) {
    let query = supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: true });

    if (year) {
        query = query
            .gte('date', `${year}-01-01`)
            .lte('date', `${year}-12-31`);
    }

    const { data: transactions, error } = await query;

    if (error) throw error;

    const monthlySummary = aggregateByMonth(transactions || []);

    const sorted = Object.entries(monthlySummary)
        .sort((a: any, b: any) => b[1].expenses - a[1].expenses);

    const totalRevenue = Object.values(monthlySummary).reduce((s: number, m: any) => s + m.revenue, 0);
    const totalExpenses = Object.values(monthlySummary).reduce((s: number, m: any) => s + m.expenses, 0);

    const anomalies = detectAnomalies(
        (transactions || []).filter(t => {
            const currentMonth = new Date().toISOString().substring(0, 7);
            return t.date.startsWith(currentMonth);
        }),
        transactions || []
    );

    const healthScore = calculateHealthScore(totalRevenue, totalExpenses, anomalies);

    return {
        summary: monthlySummary,
        top_months: sorted.slice(0, 5).map(([month, data]: any) => ({
            month,
            expenses: data.expenses,
            revenue: data.revenue,
            balance: data.balance,
        })),
        health_score: healthScore,
        anomalies: anomalies.slice(0, 3),
    };
}

/**
 * Busca previsão de gastos para o próximo mês
 */
export async function getExpensePrediction(userId: string) {
    const { data: transactions, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
        .order('date', { ascending: true });

    if (error) throw error;

    const byMonth = aggregateByMonth(transactions || []);
    const monthlyExpenses = Object.entries(byMonth)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, data]: any) => ({ month, expenses: data.expenses, revenue: data.revenue }));

    if (monthlyExpenses.length < 2) {
        return { error: 'Dados insuficientes para previsão (mínimo 2 meses)' };
    }

    // Média ponderada: meses recentes têm mais peso
    const last6 = monthlyExpenses.slice(-6);
    const weights = [1, 1.2, 1.4, 1.6, 1.8, 2.0].slice(-last6.length);
    const weightedSum = last6.reduce((sum, m, i) => sum + m.expenses * weights[i], 0);
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const weightedAvg = weightedSum / totalWeight;

    // Tendência (regressão linear simples)
    const n = last6.length;
    const x = last6.map((_, i) => i);
    const y = last6.map(m => m.expenses);
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
    const slope = n > 1 ? (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX) : 0;
    const trend = sumY > 0 ? slope / (sumY / n) : 0;
    const trendLabel = trend > 0.02 ? 'increasing' : trend < -0.02 ? 'decreasing' : 'stable';

    const predicted = weightedAvg * (1 + trend);
    const stdDev = calcStdDev(last6.map(m => m.expenses));

    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const nextMonthLabel = nextMonth.toLocaleString('pt-BR', { month: 'long', year: 'numeric' });

    return {
        predicted_amount: Math.max(0, predicted),
        confidence_interval: {
            low: Math.max(0, predicted - stdDev),
            high: predicted + stdDev,
        },
        trend: trendLabel,
        basis: `Baseado nos últimos ${last6.length} meses de histórico`,
        next_month: nextMonthLabel,
    };
}
