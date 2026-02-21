import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/api-logic/supabase-admin';
import { getGoals } from '@/lib/api-logic/goals-service';

export async function GET(req: NextRequest) {
    try {
        const authHeader = req.headers.get('authorization');
        let userId: string;
        let token: string | undefined;

        if (authHeader) {
            token = authHeader.replace('Bearer ', '');
            const { data: { user }, error } = await supabase.auth.getUser(token);
            if (error || !user) return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
            userId = user.id;
        } else {
            const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';
            const { data: existingAccounts } = await supabase.from('accounts').select('user_id').limit(1);
            userId = existingAccounts && existingAccounts.length > 0 ? existingAccounts[0].user_id : DEFAULT_USER_ID;
            token = '';
        }

        // Buscar metas ativas usando a view de progresso
        const goals = await getGoals(userId, token || '', 'active');

        // Buscar saldo e transações do mês atual para análise de fôlego financeiro
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        const { data: transactions } = await supabase
            .from('transactions')
            .select('*')
            .eq('user_id', userId)
            .eq('month', currentMonth)
            .eq('is_internal_transfer', false);

        const revenue = (transactions || [])
            .filter(t => t.type === 'CREDIT')
            .reduce((sum, t) => sum + Number(t.amount), 0);

        const expenses = (transactions || [])
            .filter(t => t.type === 'DEBIT')
            .reduce((sum, t) => sum + Number(t.amount), 0);

        const monthlySurplus = revenue - expenses;

        // Análise básica individual por meta
        const analyses = goals.map(goal => {
            const monthlyNeeded = goal.remaining_amount / Math.max(goal.months_to_complete || 1, 1);
            const isAtRisk = monthlySurplus < (goal.monthly_contribution || monthlyNeeded);

            return {
                goalId: goal.id,
                title: goal.title,
                status: isAtRisk ? 'at_risk' : 'on_track',
                monthlyNeeded,
                monthlySurplus,
                gap: Math.max(0, monthlyNeeded - monthlySurplus),
                recommendation: isAtRisk
                    ? `Sua meta "${goal.title}" está em risco. Você precisa economizar mais R$ ${(monthlyNeeded - monthlySurplus).toFixed(2)} este mês para manter o prazo.`
                    : `Você está no caminho certo para a meta "${goal.title}"! Continue assim.`
            };
        });

        return NextResponse.json({ success: true, analyses, monthlySurplus });

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
