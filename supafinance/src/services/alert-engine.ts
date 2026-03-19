import { supabase } from '../supabase';

export type AlertLevel = 'safe' | 'warning' | 'critical';

export interface AlertResult {
    id: string; // Alert ID
    category: string;
    monthlyLimit: number;
    currentSpent: number;
    percentageUsed: number;
    projectedEndOfMonth: number;
    alertLevel: AlertLevel;
}

/**
 * Checks the spending limits configured by the user against their current month's expenses.
 */
export async function checkSpendingAlerts(userId: string): Promise<AlertResult[]> {

    const alertsResult: AlertResult[] = [];

    // 1. Fetch the user's configured alerts
    const { data: alerts, error: alertsError } = await supabase
        .from('spending_alerts')
        .select('*')
        .eq('user_id', userId);

    if (alertsError || !alerts || alerts.length === 0) {
        return alertsResult; // No alerts configured
    }

    // 2. Fetch the current month's transactions (expenses specific to the user)
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

    // Assuming transactions table is called `transactions` and has a `type` == 'expense' and a `category`
    const { data: transactions, error: transError } = await supabase
        .from('transactions')
        .select('amount, category')
        .eq('user_id', userId)
        .eq('type', 'expense') // Make sure this matches your DB schema ('expense' or negative values)
        .gte('date', firstDayOfMonth)
        .lte('date', lastDayOfMonth);

    if (transError) {
        console.error('Error fetching transactions for alerts:', transError);
        return alertsResult;
    }

    // Calculate day factor for projection
    const currentDay = now.getDate();
    const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const progressRatio = currentDay / totalDaysInMonth;

    // 3. Compare limits against spent amounts
    for (const alert of alerts) {
        const categorySpent = transactions
            ?.filter((t: any) => t.category === alert.category)
            .reduce((sum: number, t: any) => sum + Math.abs(Number(t.amount)), 0) || 0;

        const percentageUsed = categorySpent > 0 ? (categorySpent / Number(alert.monthly_limit)) * 100 : 0;

        // Projection calculation: If they spent X in Y days, what will they spend in total month days?
        // Using Math.max(1) to avoid dividing by 0 if it's the 1st of the month at midnight.
        const projectedEndOfMonth = categorySpent / Math.max(progressRatio, 0.05);

        let alertLevel: AlertLevel = 'safe';
        if (percentageUsed >= 100) {
            alertLevel = 'critical';
        } else if (percentageUsed >= 80) {
            alertLevel = 'warning';
        }

        alertsResult.push({
            id: alert.id,
            category: alert.category,
            monthlyLimit: Number(alert.monthly_limit),
            currentSpent: categorySpent,
            percentageUsed: Number(percentageUsed.toFixed(1)),
            projectedEndOfMonth: Number(projectedEndOfMonth.toFixed(2)),
            alertLevel
        });

        // Optional: Log 'warning' and 'critical' alerts to the history table for tracking overtime changes
        if (alertLevel !== 'safe') {
            try {
                await supabase.from('alert_history').insert({
                    alert_id: alert.id,
                    user_id: userId,
                    category: alert.category,
                    alert_level: alertLevel,
                    percentage_used: percentageUsed,
                    current_spent: categorySpent,
                    limit_amount: alert.monthly_limit
                });
            } catch (err) {
                console.error('Failed to log alert history', err);
            }
        }
    }

    return alertsResult.sort((a, b) => b.percentageUsed - a.percentageUsed); // Highest urgency first
}
