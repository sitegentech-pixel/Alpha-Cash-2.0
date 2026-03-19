import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function DELETE(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { ids } = await req.json();

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return NextResponse.json({ error: 'IDs inválidos' }, { status: 400 });
        }

        const { error } = await supabaseAdmin
            .from('ai_conversations')
            .update({ is_deleted: true })
            .eq('user_id', auth.userId)
            .in('conversation_id', ids);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error batch deleting conversations:', error);
        return NextResponse.json({ error: 'Failed to batch delete', details: error.message }, { status: 500 });
    }
}
