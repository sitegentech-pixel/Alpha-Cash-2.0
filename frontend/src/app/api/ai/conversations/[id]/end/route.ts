import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { id } = await params;

        const { error } = await supabaseAdmin
            .from('ai_conversations')
            .update({ is_active: false, ended_at: new Date().toISOString() })
            .eq('conversation_id', id)
            .eq('user_id', auth.userId);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error ending conversation:', error);
        return NextResponse.json({ error: 'Failed to end conversation', details: error.message }, { status: 500 });
    }
}
