import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
    try {
        const supabase = await createClient();

        // Buscar usuário autenticado
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { data: conversations, error } = await supabase
            .from('v_conversation_threads')
            .select('*')
            .eq('user_id', user.id)
            .order('last_message_at', { ascending: false });

        if (error) throw error;

        return NextResponse.json({
            conversations: conversations || []
        });

    } catch (error: any) {
        console.error('Error listing conversations:', error);
        return NextResponse.json(
            { error: 'Failed to list conversations', details: error.message },
            { status: 500 }
        );
    }
}
