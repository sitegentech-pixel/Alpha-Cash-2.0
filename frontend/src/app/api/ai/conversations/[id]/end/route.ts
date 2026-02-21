import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const supabase = await createClient();

        // Buscar usuário autenticado
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { error } = await supabase
            .from('ai_conversations')
            .update({
                is_active: false,
                ended_at: new Date().toISOString()
            })
            .eq('conversation_id', id)
            .eq('user_id', user.id);

        if (error) throw error;

        return NextResponse.json({ success: true });

    } catch (error: any) {
        console.error('Error ending conversation:', error);
        return NextResponse.json(
            { error: 'Failed to end conversation', details: error.message },
            { status: 500 }
        );
    }
}
