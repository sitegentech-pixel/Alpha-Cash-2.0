import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function GET(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const url = new URL(req.url);
        const targetId = url.searchParams.get('id') || undefined;
        const userId = auth.userId;

        let query = supabaseAdmin
            .from('ai_conversations')
            .select('*')
            .eq('user_id', userId);

        if (targetId) {
            query = query.eq('conversation_id', targetId);
        }

        const { data: conversations, error } = await query
            .order('created_at', { ascending: true })
            .limit(50);

        if (error) throw error;

        if (!conversations || conversations.length === 0) {
            return NextResponse.json({ messages: [], conversationId: targetId || null });
        }

        const latestConversationId = targetId || conversations[conversations.length - 1].conversation_id;
        const threadMessages = conversations.filter(c => c.conversation_id === latestConversationId);

        const messages = threadMessages.flatMap(conv => [
            {
                id: `${conv.id}-user`,
                role: 'user',
                content: conv.user_message,
                timestamp: conv.created_at,
                analysisType: conv.scope,
                personality: conv.personality
            },
            {
                id: `${conv.id}-ai`,
                role: 'assistant',
                content: conv.ai_response,
                timestamp: conv.created_at,
                cached: false,
                entryId: conv.id,
                tokensUsed: conv.tokens_used,
                personality: conv.personality,
                needsContext: conv.needs_context,
                contextType: conv.context_type,
                contextData: conv.context_data
            }
        ]);

        return NextResponse.json({
            messages: messages.filter(m => m.content),
            conversationId: latestConversationId,
            personality: threadMessages[0]?.personality || 'professor'
        });
    } catch (error: any) {
        console.error('Error loading latest conversation:', error);
        return NextResponse.json({ error: 'Failed to load conversation', details: error.message }, { status: 500 });
    }
}
