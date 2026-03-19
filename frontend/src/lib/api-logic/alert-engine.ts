import { supabaseAdmin as supabase } from './supabase-service';

export interface SpendingAlert {
    category: string;
    currentSpent: number;
    limit: number;
    percentageUsed: number;
    alertLevel: 'safe' | 'warning' | 'danger' | 'exceeded';
    daysRemaining: number;
    projectedTotal: number;
    averageLastMonths: number;
    isAboveAverage: boolean;
    message?: string;
    id?: string;
}

export async function checkSpendingAlerts(userId: string): Promise<SpendingAlert[]> {
    const { data: rules } = await supabase
        .from('spending_alerts')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true);

    if (!rules || rules.length === 0) return [];

    const alerts: SpendingAlert[] = [];

    const currentMonth = new Date().toISOString().substring(0, 7);
    const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    const currentDay = new Date().getDate();
    const daysRemaining = daysInMonth - currentDay || 1;

    for (const rule of rules) {
        const { data: transactions } = await supabase
            .from('transactions')
            .select('amount, date')
            .eq('user_id', userId)
            .eq('category', rule.category)
            .eq('type', 'DEBIT')
            .neq('is_internal_transfer', true)
            .gte('date', `${currentMonth}-01`)
            .lte('date', `${currentMonth}-${daysInMonth.toString().padStart(2, '0')}`);

        const currentSpent = transactions?.reduce((sum, t) => sum + Math.abs(t.amount), 0) || 0;
        const percentageUsed = (currentSpent / rule.monthly_limit) * 100;

        let averageLastMonths = 0;
        if (rule.compare_with_average && rule.average_months > 0) {
            const pastMonthsStart = getMonthsAgo(rule.average_months);
            const { data: historicTransactions } = await supabase
                .from('transactions')
                .select('amount, date')
                .eq('user_id', userId)
                .eq('category', rule.category)
                .eq('type', 'DEBIT')
                .neq('is_internal_transfer', true)
                .gte('date', `${pastMonthsStart}-01`)
                .lt('date', `${currentMonth}-01`);

            if (historicTransactions && historicTransactions.length > 0) {
                const monthlyTotals = groupByMonth(historicTransactions);
                averageLastMonths = calculateAverage(monthlyTotals);
            }
        }

        const dailyAverage = currentDay > 0 ? (currentSpent / currentDay) : 0;
        const projectedTotal = dailyAverage * daysInMonth;

        let alertLevel: SpendingAlert['alertLevel'] = 'safe';
        if (percentageUsed >= rule.alert_threshold || percentageUsed >= 100) {
            alertLevel = 'exceeded';
        } else if (percentageUsed >= 90) {
            alertLevel = 'danger';
        } else if (percentageUsed >= rule.warning_threshold) {
            alertLevel = 'warning';
        }

        const isAboveAverage = averageLastMonths > 0 ? (currentSpent > (averageLastMonths * 1.2)) : false;

        if (alertLevel !== 'safe' || isAboveAverage) {
            const alert: SpendingAlert = {
                category: rule.category,
                currentSpent,
                limit: rule.monthly_limit,
                percentageUsed: Math.round(percentageUsed),
                alertLevel,
                daysRemaining,
                projectedTotal,
                averageLastMonths,
                isAboveAverage
            };

            alert.message = generateAlertMessage(alert);
            alerts.push(alert);

            await saveAlertToHistory(userId, rule.id, alert);
        }
    }

    return alerts;
}

function getMonthsAgo(months: number): string {
    const date = new Date();
    date.setMonth(date.getMonth() - months);
    return date.toISOString().substring(0, 7);
}

function groupByMonth(transactions: any[]): Record<string, number> {
    const grouped: Record<string, number> = {};

    transactions.forEach(t => {
        const month = t.date.substring(0, 7);
        if (!grouped[month]) grouped[month] = 0;
        grouped[month] += Math.abs(t.amount);
    });

    return grouped;
}

function calculateAverage(monthlyTotals: Record<string, number>): number {
    const values = Object.values(monthlyTotals);
    return values.reduce((sum, val) => sum + val, 0) / values.length;
}

async function saveAlertToHistory(userId: string, ruleId: string, alert: SpendingAlert) {
    const today = new Date().toISOString().split('T')[0];

    const { data: existing } = await supabase
        .from('alert_history')
        .select('id')
        .eq('user_id', userId)
        .eq('alert_rule_id', ruleId)
        .gte('created_at', `${today}T00:00:00Z`)
        .single();

    if (existing) return;

    const { data, error } = await supabase
        .from('alert_history')
        .insert({
            user_id: userId,
            alert_rule_id: ruleId,
            category: alert.category,
            current_spent: alert.currentSpent,
            limit_amount: alert.limit,
            percentage_used: alert.percentageUsed,
            alert_type: getAlertType(alert),
            message: alert.message
        })
        .select()
        .single();

    if (error) {
        console.error('Error saving alert history:', error);
    }

    if (data?.id) {
        alert.id = data.id;
    }
}

function generateAlertMessage(alert: SpendingAlert): string {
    const { category, currentSpent, limit, percentageUsed, projectedTotal, daysRemaining, averageLastMonths, isAboveAverage } = alert;

    let message = '';

    if (alert.alertLevel === 'exceeded') {
        message = `🚨 LIMITE ULTRAPASSADO: ${category}\n\nVocê já gastou R$ ${currentSpent.toFixed(2)} (${percentageUsed}% do limite de R$ ${limit.toFixed(2)}).\n\nSe continuar nesse ritmo, vai gastar R$ ${projectedTotal.toFixed(2)} até o fim do mês!\n\n💡 AÇÃO: Reduza gastos em ${category} pelos próximos ${daysRemaining} dias.`;

    } else if (alert.alertLevel === 'danger') {
        const dailyLimit = ((limit - currentSpent) / daysRemaining).toFixed(2);
        message = `⚠️ ATENÇÃO CRÍTICA: ${category} em ${percentageUsed}%\n\nVocê gastou R$ ${currentSpent.toFixed(2)} de R$ ${limit.toFixed(2)}.\n\nFaltam ${daysRemaining} dias do mês. Se continuar no ritmo atual, vai estourar o limite em R$ ${(projectedTotal - limit).toFixed(2)}!\n\n💡 AÇÃO: Limite gastos em ${category} a R$ ${dailyLimit}/dia.`;

    } else if (alert.alertLevel === 'warning') {
        message = `⚠️ Alerta: ${category} em ${percentageUsed}%\n\nVocê já gastou R$ ${currentSpent.toFixed(2)} de R$ ${limit.toFixed(2)}.\n\nProjeção para o mês: R$ ${projectedTotal.toFixed(2)}\n\n💡 Fique de olho nos gastos em ${category} pelos próximos ${daysRemaining} dias.`;
    }

    if (isAboveAverage && averageLastMonths > 0 && alert.alertLevel !== 'exceeded') {
        const timesBigger = (((currentSpent / averageLastMonths) - 1) * 100).toFixed(0);
        const connector = message ? '\n\n' : '';
        message += `${connector}📊 Você está gastando ${timesBigger}% ACIMA da sua média de R$ ${averageLastMonths.toFixed(2)}.`;
    }

    return message;
}

function getAlertType(alert: SpendingAlert): string {
    if (alert.percentageUsed >= 100) return 'exceeded';
    if (alert.percentageUsed >= 90) return 'danger_90';
    if (alert.percentageUsed >= 80) return 'warning_80';
    if (alert.isAboveAverage) return 'above_average';
    return 'info';
}
