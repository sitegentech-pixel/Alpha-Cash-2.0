import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
    try {
        const supabase = await createClient();

        const { data: conversations, error } = await supabase
            .from('ai_conversations')
            .select('*')
            .order('created_at', { ascending: true })
            .limit(50);

        if (error) throw error;

        if (!conversations || conversations.length === 0) {
            return NextResponse.json({ messages: [], conversationId: null });
        }

        // Get the most recent conversation_id
        const latestConversationId = conversations[conversations.length - 1].conversation_id;

        // Filter to only the latest conversation thread
        const threadMessages = conversations.filter(c => c.conversation_id === latestConversationId);

        const messages = threadMessages.flatMap(conv => [
            {
                id: `${conv.id}-user`,
                role: 'user' as const,
                content: conv.user_message,
                timestamp: conv.created_at,
                analysisType: conv.scope,
                personality: conv.personality
            },
            {
                id: `${conv.id}-ai`,
                role: 'assistant' as const,
                content: conv.ai_response,
                timestamp: conv.created_at,
                cached: false,
                entryId: conv.id,
                tokensUsed: conv.tokens_used,
                personality: conv.personality
            }
        ]);

        return NextResponse.json({
            messages: messages.filter(m => m.content), // Apenas mensagens com conteúdo
            conversationId: latestConversationId,
            personality: threadMessages[0]?.personality || 'professor'
        });
    } catch (error: any) {
        console.error('Error loading conversations:', error);
        return NextResponse.json({ messages: [], conversationId: null });
    }
}
