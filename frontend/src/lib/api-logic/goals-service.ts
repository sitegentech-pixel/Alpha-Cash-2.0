import { createAuthClient } from './supabase-admin';

export interface Goal {
    id: string;
    user_id: string;
    title: string;
    description?: string;
    icon?: string;
    color?: string;
    type: 'savings' | 'purchase' | 'investment' | 'debt' | 'emergency' | 'travel' | 'custom';
    category?: string;
    target_amount: number;
    current_amount: number;
    monthly_contribution?: number;
    start_date: string;
    target_date?: string;
    completed_date?: string;
    status: 'active' | 'completed' | 'paused' | 'cancelled';
    auto_track: boolean;
    linked_category?: string;
    priority: number;
    progress_percentage: number;
    remaining_amount: number;
    days_remaining?: number;
    months_to_complete?: number;
}

export interface Contribution {
    id: string;
    goal_id: string;
    amount: number;
    contribution_date: string;
    description?: string;
    is_manual: boolean;
    transaction_id?: string;
}

/**
 * List all goals for a user using the progress view
 */
export async function getGoals(userId: string, token: string, status?: string): Promise<Goal[]> {
    const userSupabase = createAuthClient(token);
    let query = userSupabase
        .from('v_goal_progress')
        .select('*')
        .eq('user_id', userId)
        .order('priority', { ascending: true })
        .order('created_at', { ascending: false });

    if (status) {
        query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Erro ao buscar metas: ${error.message}`);
    return data || [];
}

/**
 * Get a single goal by ID with progress
 */
export async function getGoalById(goalId: string, userId: string, token: string): Promise<Goal> {
    const userSupabase = createAuthClient(token);
    const { data, error } = await userSupabase
        .from('v_goal_progress')
        .select('*')
        .eq('id', goalId)
        .eq('user_id', userId)
        .single();

    if (error) throw new Error(`Erro ao buscar meta: ${error.message}`);
    return data;
}

/**
 * Create a new goal
 */
export async function createGoal(
    userId: string,
    goalData: Partial<Goal>,
    token: string
): Promise<Goal> {
    const userSupabase = createAuthClient(token);

    // Sanitizar dados para evitar strings vazias em campos de data ou numéricos
    const insertData: any = {
        ...goalData,
        user_id: userId,
        status: 'active',
        current_amount: 0
    };

    if (insertData.target_date === '') delete insertData.target_date;
    if (insertData.monthly_contribution === '' || insertData.monthly_contribution === undefined) {
        delete insertData.monthly_contribution;
    }

    const { data, error } = await userSupabase
        .from('goals')
        .insert(insertData)
        .select()
        .single();

    if (error) throw new Error(`Erro ao criar meta: ${error.message}`);
    return data;
}

/**
 * Add a manual contribution to a goal
 */
export async function addContribution(
    goalId: string,
    amount: number,
    description: string,
    token: string
): Promise<Contribution> {
    const userSupabase = createAuthClient(token);
    const { data, error } = await userSupabase
        .from('goal_contributions')
        .insert({
            goal_id: goalId,
            amount,
            description,
            is_manual: true,
            contribution_date: new Date().toISOString().split('T')[0]
        })
        .select()
        .single();

    if (error) throw new Error(`Erro ao adicionar contribuição: ${error.message}`);
    return data;
}

/**
 * Update a goal's information
 */
export async function updateGoal(
    goalId: string,
    userId: string,
    goalData: Partial<Goal>,
    token: string
): Promise<Goal> {
    const userSupabase = createAuthClient(token);
    const { data, error } = await userSupabase
        .from('goals')
        .update(goalData)
        .eq('id', goalId)
        .eq('user_id', userId)
        .select()
        .single();

    if (error) throw new Error(`Erro ao atualizar meta: ${error.message}`);
    return data;
}

/**
 * Delete a goal
 */
export async function deleteGoal(goalId: string, userId: string, token: string): Promise<void> {
    const userSupabase = createAuthClient(token);
    const { error } = await userSupabase
        .from('goals')
        .delete()
        .eq('id', goalId)
        .eq('user_id', userId);

    if (error) throw new Error(`Erro ao deletar meta: ${error.message}`);
}

export const goalsApi = {
  getGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  contribute: addContribution
};

