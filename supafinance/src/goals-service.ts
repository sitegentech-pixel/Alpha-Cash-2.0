import { createClient } from '@supabase/supabase-js';
import { estimateCategory } from './gemini-analyzer';
import 'dotenv/config';

// ============================================
// INTERFACES
// ============================================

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

/**
 * Create authenticated Supabase client
 */
function createAuthClient(token: string) {
    return createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_ANON_KEY!,
        {
            global: {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        }
    );
}

// ============================================
// CREATE GOAL
// ============================================

export async function createGoal(
    userId: string,
    category: string,
    targetAmount: number,
    period: 'monthly' | 'yearly',
    token: string
): Promise<Goal> {
    const userSupabase = createAuthClient(token);

    if (targetAmount <= 0) {
        throw new Error('O valor da meta deve ser maior que zero');
    }

    const { data, error } = await userSupabase
        .from('goals')
        .insert({
            user_id: userId,
            category: category.toLowerCase(),
            target_amount: targetAmount,
            period
        })
        .select()
        .single();

    if (error) {
        throw new Error(`Erro ao criar meta: ${error.message}`);
    }

    return data;
}

// ============================================
// GET GOALS STATUS
// ============================================

export async function getGoalsStatus(
    userId: string,
    token: string
): Promise<GoalStatus[]> {
    const userSupabase = createAuthClient(token);

    // Fetch active goals
    const { data: goals, error: goalsError } = await userSupabase
        .from('goals')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true);

    if (goalsError) {
        throw new Error(`Erro ao buscar metas: ${goalsError.message}`);
    }

    if (!goals || goals.length === 0) {
        return [];
    }

    // For each goal, calculate current spending
    const statuses: GoalStatus[] = [];

    for (const goal of goals) {
        // Determine date range based on period
        let startDate: string;
        let endDate: string;

        const now = new Date();

        if (goal.period === 'monthly') {
            // Current month
            const year = now.getFullYear();
            const month = now.getMonth() + 1;
            startDate = `${year}-${String(month).padStart(2, '0')}-01`;
            const lastDay = new Date(year, month, 0).getDate();
            endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
        } else {
            // Current year
            const year = now.getFullYear();
            startDate = `${year}-01-01`;
            endDate = `${year}-12-31`;
        }

        // Fetch transactions in category
        const { data: transactions, error: txError } = await userSupabase
            .from('transactions')
            .select('amount, description, category, type')
            .eq('user_id', userId)
            .eq('type', 'DEBIT')
            .gte('date', startDate)
            .lte('date', endDate);

        if (txError) {
            console.error(`Erro ao buscar transações para meta ${goal.id}:`, txError);
            continue;
        }

        // Filter by category (match stored category or auto-detect)
        const categoryTransactions = (transactions || []).filter(t => {
            const txCategory = t.category || estimateCategory(t.description);
            return txCategory.toLowerCase() === goal.category.toLowerCase();
        });

        const spent = categoryTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);
        const target = parseFloat(goal.target_amount);
        const percentual = target > 0 ? (spent / target) * 100 : 0;

        let status: 'OK' | 'ALERTA' | 'EXCEDIDO' = 'OK';
        let alerta: string | undefined;

        if (percentual >= 100) {
            status = 'EXCEDIDO';
            alerta = `Você gastou R$ ${(spent - target).toFixed(2)} acima da meta!`;
        } else if (percentual >= 80) {
            status = 'ALERTA';
            alerta = `Atenção: você já gastou ${percentual.toFixed(0)}% da meta.`;
        }

        statuses.push({
            goal: {
                id: goal.id,
                category: goal.category,
                target_amount: target,
                period: goal.period
            },
            spent,
            target,
            percentual: Math.round(percentual * 100) / 100,
            status,
            alerta
        });
    }

    return statuses;
}

// ============================================
// GET USER GOALS
// ============================================

export async function getUserGoals(
    userId: string,
    token: string
): Promise<Goal[]> {
    const userSupabase = createAuthClient(token);

    const { data, error } = await userSupabase
        .from('goals')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

    if (error) {
        throw new Error(`Erro ao buscar metas: ${error.message}`);
    }

    return data || [];
}

// ============================================
// UPDATE GOAL
// ============================================

export async function updateGoal(
    goalId: string,
    updates: Partial<Pick<Goal, 'target_amount' | 'is_active'>>,
    token: string
): Promise<Goal> {
    const userSupabase = createAuthClient(token);

    const { data, error } = await userSupabase
        .from('goals')
        .update({
            ...updates,
            updated_at: new Date().toISOString()
        })
        .eq('id', goalId)
        .select()
        .single();

    if (error) {
        throw new Error(`Erro ao atualizar meta: ${error.message}`);
    }

    return data;
}

// ============================================
// DELETE GOAL
// ============================================

export async function deleteGoal(
    goalId: string,
    token: string
): Promise<void> {
    const userSupabase = createAuthClient(token);

    const { error } = await userSupabase
        .from('goals')
        .update({ is_active: false })
        .eq('id', goalId);

    if (error) {
        throw new Error(`Erro ao deletar meta: ${error.message}`);
    }
}
