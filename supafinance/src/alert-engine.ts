import { supabaseAdmin as supabase } from './supabase';
import { PostgrestResponse } from '@supabase/supabase-js';

export interface SpendingAlert {
    category: string;
    currentSpent: number;
    limit: number;
    percentageUsed: number;
    alertLevel: 'safe' | 'warning' | 'danger' | 'exceeded';
    daysRemaining: number;
    projectedTotal: number; // Projeção se continuar no ritmo atual
    averageLastMonths: number;
    isAboveAverage: boolean;
    message?: string;
    id?: string;
}

export async function checkSpendingAlerts(userId: string): Promise<SpendingAlert[]> {
    // 1. Buscar regras de alerta do usuário
    const { data: rules } = await supabase
        .from('spending_alerts')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true);

    if (!rules || rules.length === 0) {
        return [];
    }

    const alerts: SpendingAlert[] = [];

    const currentMonth = new Date().toISOString().substring(0, 7); // "2026-02"
    const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    const currentDay = new Date().getDate();
    const daysRemaining = daysInMonth - currentDay || 1; // Evitar divisão por zero no último dia

    for (const rule of rules) {
        // 2. Calcular gasto atual na categoria
        // Nota: Como 'month' pode não estar na tabela transactions (apenas date), filtraremos por LIKE ou manipulando date.
        // O schema original usa date: string; // YYYY-MM-DD
        const { data: transactions } = await supabase
            .from('transactions')
            .select('amount, date')
            .eq('user_id', userId)
            .eq('category', rule.category)
            .eq('type', 'DEBIT')
            .neq('is_internal_transfer', true) // ignora transferencias internas se exixtir
            .gte('date', `${currentMonth}-01`)
            .lte('date', `${currentMonth}-${daysInMonth.toString().padStart(2, '0')}`);

        // As transações de débito geralmente vêm positivas ou negativas dependendo de quem importou, 
        // então usaremos Math.abs() para garantir o total somado.
        const currentSpent = transactions?.reduce((sum, t) => sum + Math.abs(t.amount), 0) || 0;
        const percentageUsed = (currentSpent / rule.monthly_limit) * 100;

        // 3. Calcular média dos últimos meses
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

        // 4. Projetar gasto total do mês se continuar no ritmo atual
        const dailyAverage = currentDay > 0 ? (currentSpent / currentDay) : 0;
        const projectedTotal = dailyAverage * daysInMonth;

        // 5. Determinar nível de alerta
        let alertLevel: SpendingAlert['alertLevel'] = 'safe';
        if (percentageUsed >= rule.alert_threshold || percentageUsed >= 100) {
            alertLevel = 'exceeded';
        } else if (percentageUsed >= 90) { // Fixa threshold de danger próximo ao limite
            alertLevel = 'danger';
        } else if (percentageUsed >= rule.warning_threshold) {
            alertLevel = 'warning';
        }

        const isAboveAverage = averageLastMonths > 0 ? (currentSpent > (averageLastMonths * 1.2)) : false; // 20% acima da média

        // 6. Criar alerta se necessário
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

            // 7. Salvar no histórico de alertas diários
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
        if (!grouped[month]) {
            grouped[month] = 0;
        }
        grouped[month] += Math.abs(t.amount);
    });

    return grouped;
}

function calculateAverage(monthlyTotals: Record<string, number>): number {
    const values = Object.values(monthlyTotals);
    return values.reduce((sum, val) => sum + val, 0) / values.length;
}

async function saveAlertToHistory(userId: string, ruleId: string, alert: SpendingAlert) {
    // Verificar se já foi criado alerta similar hoje
    const today = new Date().toISOString().split('T')[0];

    const { data: existing } = await supabase
        .from('alert_history')
        .select('id')
        .eq('user_id', userId)
        .eq('alert_rule_id', ruleId)
        .gte('created_at', `${today}T00:00:00Z`)
        .single();

    if (existing) {
        return; // Já alertou hoje para esta regra
    }

    // Salvar novo alerta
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
        console.error('Error saving alert history relative to db:', error);
    }

    // Se for sucesso na insersão associamos o ID caso precise no loop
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
