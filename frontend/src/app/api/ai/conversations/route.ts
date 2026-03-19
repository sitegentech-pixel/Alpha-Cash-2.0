import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function GET(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { data: conversations, error } = await supabaseAdmin
            .from('v_conversation_threads')
            .select('*')
            .eq('user_id', auth.userId)
            .order('last_message_at', { ascending: false });

        if (error) throw error;

        return NextResponse.json({ conversations: conversations || [] });
    } catch (error: any) {
        console.error('Error listing conversations:', error);
        return NextResponse.json({ error: 'Failed to list conversations', details: error.message }, { status: 500 });
    }
}
