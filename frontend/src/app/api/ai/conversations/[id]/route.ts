import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { id } = await params;

        const { error } = await supabaseAdmin
            .from('ai_conversations')
            .update({ is_deleted: true })
            .eq('conversation_id', id)
            .eq('user_id', auth.userId);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: 'Failed to delete conversation', details: error.message }, { status: 500 });
    }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { id } = await params;

        const { data, error } = await supabaseAdmin
            .from('ai_conversations')
            .select('*')
            .eq('conversation_id', id)
            .eq('user_id', auth.userId)
            .order('created_at', { ascending: true });

        if (error) throw error;

        return NextResponse.json({ messages: data || [] });
    } catch (error: any) {
        return NextResponse.json({ error: 'Failed to get conversation', details: error.message }, { status: 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { id } = await params;
        const body = await req.json();

        // Se body tem is_pinned, é operação de pin
        if (body.hasOwnProperty('is_pinned')) {
            const { error } = await supabaseAdmin
                .from('ai_conversations')
                .update({ is_pinned: body.is_pinned })
                .eq('conversation_id', id)
                .eq('user_id', auth.userId);

            if (error) throw error;
            return NextResponse.json({ success: true });
        }

        return NextResponse.json({ error: 'Operação não reconhecida' }, { status: 400 });
    } catch (error: any) {
        return NextResponse.json({ error: 'Failed to update conversation', details: error.message }, { status: 500 });
    }
}
