import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { checkSpendingAlerts } from '@/lib/api-logic/alert-engine';

// Mantido para compatibilidade — redireciona para implementação direta
export async function GET(request: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const alerts = await checkSpendingAlerts(auth.userId);
        return NextResponse.json({ alerts });
    } catch (error: any) {
        return NextResponse.json({ error: 'Internal Server Error', details: error.message }, { status: 500 });
    }
}
