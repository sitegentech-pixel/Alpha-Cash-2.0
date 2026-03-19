import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { getGoals, createGoal } from '@/lib/api-logic/goals-service';

export async function GET(req: NextRequest) {
    try {
        const searchParams = req.nextUrl.searchParams;
        const status = searchParams.get('status') || undefined;

        const session = await getSessionToken();
        if (!session) {
            return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
        }

        const goals = await getGoals(session.userId, session.token, status);
        return NextResponse.json({ success: true, goals });

    } catch (error: any) {
        console.error('[/api/goals GET]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const session = await getSessionToken();
        if (!session) {
            return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
        }

        const goalData = await req.json();
        const goal = await createGoal(session.userId, goalData, session.token);
        return NextResponse.json({ success: true, goal });

    } catch (error: any) {
        console.error('[/api/goals POST]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
