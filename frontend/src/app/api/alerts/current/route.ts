import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { checkSpendingAlerts } from '@/lib/api-logic/alert-engine';

export async function GET(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const alerts = await checkSpendingAlerts(auth.userId);
        return NextResponse.json({ alerts });
    } catch (error: any) {
        console.error('API Error in /api/alerts/current:', error);
        return NextResponse.json({ error: 'Failed to fetch alerts', details: error.message }, { status: 500 });
    }
}
