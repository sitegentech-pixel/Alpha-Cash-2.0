import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/api-logic/supabase-admin';
import { getGoals, createGoal } from '@/lib/api-logic/goals-service';

export async function GET(req: NextRequest) {
    try {
        const searchParams = req.nextUrl.searchParams;
        const status = searchParams.get('status') || undefined;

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

        const goals = await getGoals(userId, token || '', status);
        return NextResponse.json({ success: true, goals });

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const goalData = await req.json();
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

        const goal = await createGoal(userId, goalData, token || '');
        return NextResponse.json({ success: true, goal });

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

