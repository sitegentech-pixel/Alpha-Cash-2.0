import { estimateCategory } from './gemini-analyzer';
import { createAuthClient } from './supabase-admin';

export interface Goal {
    id: string;
    user_id: string;
    category: string;
    target_amount: number;
    period: 'monthly' | 'yearly';
    start_date: string;
    end_date?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface GoalStatus {
    goal: {
        id: string;
        category: string;
        target_amount: number;
        period: string;
    };
    spent: number;
    target: number;
    percentual: number;
    status: 'OK' | 'ALERTA' | 'EXCEDIDO';
    alerta?: string;
}

export async function createGoal(
    userId: string,
    category: string,
    targetAmount: number,
    period: 'monthly' | 'yearly',
    token: string
): Promise<Goal> {
    const userSupabase = createAuthClient(token);
    if (targetAmount <= 0) throw new Error('O valor da meta deve ser maior que zero');
    const { data, error } = await userSupabase
        .from('goals')
        .insert({ user_id: userId, category: category.toLowerCase(), target_amount: targetAmount, period })
        .select().single();
    if (error) throw new Error(`Erro ao criar meta: ${error.message}`);
    return data;
}

export async function getGoalsStatus(userId: string, token: string): Promise<GoalStatus[]> {
    const userSupabase = createAuthClient(token);
    const { data: goals, error: goalsError } = await userSupabase.from('goals').select('*').eq('user_id', userId).eq('is_active', true);
    if (goalsError) throw new Error(`Erro ao buscar metas: ${goalsError.message}`);
    if (!goals || goals.length === 0) return [];

    const statuses: GoalStatus[] = [];
    for (const goal of goals) {
        let startDate: string;
        let endDate: string;
        const now = new Date();
        if (goal.period === 'monthly') {
            const year = now.getFullYear();
            const month = now.getMonth() + 1;
            startDate = `${year}-${String(month).padStart(2, '0')}-01`;
            endDate = `${year}-${String(month).padStart(2, '0')}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;
        } else {
            const year = now.getFullYear();
            startDate = `${year}-01-01`;
            endDate = `${year}-12-31`;
        }

        const { data: transactions } = await userSupabase.from('transactions').select('amount, description, category, type').eq('user_id', userId).eq('type', 'DEBIT').gte('date', startDate).lte('date', endDate);
        const categoryTransactions = (transactions || []).filter(t => (t.category || estimateCategory(t.description)).toLowerCase() === goal.category.toLowerCase());
        const spent = categoryTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);
        const target = parseFloat(goal.target_amount);
        const percentual = target > 0 ? (spent / target) * 100 : 0;

        let status: 'OK' | 'ALERTA' | 'EXCEDIDO' = 'OK';
        if (percentual >= 100) status = 'EXCEDIDO';
        else if (percentual >= 80) status = 'ALERTA';

        statuses.push({
            goal: { id: goal.id, category: goal.category, target_amount: target, period: goal.period },
            spent, target, percentual: Math.round(percentual * 100) / 100, status,
            alerta: status === 'EXCEDIDO' ? `Excedeu R$ ${(spent - target).toFixed(2)}` : status === 'ALERTA' ? `Gasto em ${percentual.toFixed(0)}%` : undefined
        });
    }
    return statuses;
}
