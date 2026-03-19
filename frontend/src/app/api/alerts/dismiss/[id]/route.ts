import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { id } = await params;

        // Marcar o alerta no histórico como dispensado (dismissed)
        const { error } = await supabaseAdmin
            .from('alert_history')
            .update({ dismissed_at: new Date().toISOString() })
            .eq('id', id)
            .eq('user_id', auth.userId);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error dismissing alert:', error);
        return NextResponse.json({ error: 'Failed to dismiss alert', details: error.message }, { status: 500 });
    }
}
