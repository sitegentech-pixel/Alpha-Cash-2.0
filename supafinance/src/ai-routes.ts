import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { geminiClient } from './gemini-client';
import { AI_PERSONALITIES } from './ai-personalities';
import { supabase } from './supabase';
import crypto from 'crypto';

export async function aiRoutes(app: FastifyInstance) {

    // Middleware de autenticação no Fastify
    app.addHook('preHandler', async (request, reply) => {
        // Se a rota é /ai/*, verificar autenticação
        if (request.url.startsWith('/ai/')) {
            const userId = request.headers['x-user-id'];

            if (!userId) {
                console.error('❌ [FASTIFY] X-User-ID header faltando');
                return reply.code(401).send({ error: 'Unauthorized' });
            }

            console.log('✅ [FASTIFY] User ID:', userId);

            // Adicionar ao request para usar nas rotas
            (request as any).userId = userId;
        }
    });

    // POST /ai/conversations/new
    app.post('/ai/conversations/new', async (request: FastifyRequest, reply: FastifyReply) => {
        try {
            const userId = (request as any).userId;
            const { personality = 'professor' } = request.body as { personality?: string };

            console.log(`[Conversations/New] Criando manualmente nova conversa para persona: ${personality}`);

            // Finalizar conversas ativas
            await supabase
                .from('ai_conversations')
                .update({
                    is_active: false,
                    ended_at: new Date().toISOString()
                })
                .eq('user_id', userId)
                .eq('is_active', true);

            const newConvId = crypto.randomUUID();

            const greetings: Record<string, string> = {
                professor: 'Olá! 🎓 Sou seu Professor de Finanças. Como posso ajudar?',
                specialist: 'Olá! 📊 Sou Especialista em Investimentos. Qual análise você precisa?',
                friend: 'E aí! 😊 Tudo bem? O que tá rolando?',
                advisor: 'Olá! 🧭 Sou seu Conselheiro Financeiro. Vamos conversar?',
                analyst: 'Olá! 📈 Sou o Analista de Dados. Pronto para análise?'
            };

            const greeting = greetings[personality] || greetings.professor;

            // Criar nova conversa com mensagem de boas-vindas
            const { error: insertError } = await supabase
                .from('ai_conversations')
                .insert({
                    conversation_id: newConvId,
                    user_id: userId,
                    user_message: '',
                    ai_response: greeting,
                    personality: personality,
                    is_active: true,
                    created_at: new Date().toISOString()
                });

            if (insertError) {
                console.error('Error inserting new conversation:', insertError);
                throw insertError;
            }

            return {
                conversationId: newConvId,
                personality,
                greeting
            };
        } catch (error: any) {
            console.error('Error creating conversation:', error);
            return reply.code(500).send({
                error: 'Failed to create conversation',
                details: error.message
            });
        }
    });

    // GET /ai/conversations/latest
    app.get('/ai/conversations/latest', async (request: FastifyRequest, reply: FastifyReply) => {
        try {
            const userId = (request as any).userId;

            const { data: conversations, error } = await supabase
                .from('ai_conversations')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: true })
                .limit(50);

            if (error) throw error;

            if (!conversations || conversations.length === 0) {
                return { messages: [], conversationId: null };
            }

            // Get the most recent conversation_id
            const latestConversationId = conversations[conversations.length - 1].conversation_id;

            // Filter to only the latest conversation thread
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
                    personality: conv.personality
                }
            ]);

            return {
                messages: messages.filter(m => m.content), // Apenas mensagens com conteúdo
                conversationId: latestConversationId,
                personality: threadMessages[0]?.personality || 'professor'
            };
        } catch (error: any) {
            console.error('Error loading latest conversation:', error);
            return reply.code(500).send({
                error: 'Failed to load conversation',
                details: error.message
            });
        }
    });

    // POST /ai/conversations/:id/end
    app.post<{ Params: { id: string } }>('/ai/conversations/:id/end', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const { id } = request.params;

            const { error } = await supabase
                .from('ai_conversations')
                .update({
                    is_active: false,
                    ended_at: new Date().toISOString()
                })
                .eq('conversation_id', id)
                .eq('user_id', userId);

            if (error) throw error;

            return { success: true };
        } catch (error: any) {
            console.error('Error ending conversation:', error);
            return reply.code(500).send({
                error: 'Failed to end conversation',
                details: error.message
            });
        }
    });

    // GET /ai/conversations
    app.get('/ai/conversations', async (request: FastifyRequest, reply: FastifyReply) => {
        try {
            const userId = (request as any).userId;

            const { data: conversations, error } = await supabase
                .from('v_conversation_threads')
                .select('*')
                .eq('user_id', userId)
                .order('last_message_at', { ascending: false });

            if (error) throw error;

            return {
                conversations: conversations || []
            };
        } catch (error: any) {
            console.error('Error listing conversations:', error);
            return reply.code(500).send({
                error: 'Failed to list conversations',
                details: error.message
            });
        }
    });

    // POST /ai/chat
    app.post<{ Body: { message: string, conversationId: string, personality: string, scope?: string, month?: number, year?: number } }>('/ai/chat', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const { message, conversationId, personality, scope = 'all', month, year } = request.body;

            if (!conversationId) {
                console.warn(`[Chat] Tentativa de chat sem conversationId (User: ${userId})`);
                return reply.code(400).send({ error: 'Conversation ID missing' });
            }

            console.log(`[Chat] Incoming | ID: ${conversationId} | Persona: ${personality} | Scope: ${scope}`);

            // 1. Fetch complete financial context with scope filtering
            const contextData = await fetchScopedContext(supabase, userId, scope, month, year);

            // 2. Load conversation history
            const history = await loadConversationHistory(supabase, conversationId, userId);

            // 3. Setup Personality
            const personalityKey = (personality && AI_PERSONALITIES[personality as keyof typeof AI_PERSONALITIES])
                ? personality
                : 'professor';

            const personalityPrompt = AI_PERSONALITIES[personalityKey as keyof typeof AI_PERSONALITIES].systemPrompt;
            const systemPrompt = buildCompleteSystemPrompt(contextData, personalityPrompt, scope, month, year);

            // 4. Summarize history
            const conversationHistory = history
                ?.filter((h: any) => h.user_message && h.ai_response)
                .map((h: any) => `Usuário: ${h.user_message}\nAssistente: ${h.ai_response}`)
                .join('\n\n') || '';

            const fullPrompt = `${systemPrompt}

## HISTÓRICO DA CONVERSA

${conversationHistory}

## NOVA PERGUNTA DO USUÁRIO

${message}`;

            // 5. Call Gemini
            const analysis = await geminiClient.generate(fullPrompt, {
                temperature: 0.7,
                maxOutputTokens: 4096,
                timeoutMs: 30000
            });

            // 6. Save conversation entry
            await supabase
                .from('ai_conversations')
                .insert({
                    conversation_id: conversationId,
                    user_id: userId,
                    user_message: message,
                    ai_response: analysis.text,
                    personality: personalityKey,
                    scope,
                    tokens_used: analysis.tokensUsed,
                    created_at: new Date().toISOString()
                });

            return {
                response: analysis.text,
                personality: personalityKey,
                tokensUsed: analysis.tokensUsed,
                modelUsed: analysis.modelUsed
            };
        } catch (error: any) {
            console.error('AI Chat Error:', error);
            return reply.code(500).send({
                error: 'Falha na análise',
                details: error.message
            });
        }
    });

}

// ==========================================
// FUNÇÕES AUXILIARES DO CHAT DE IA
// ==========================================

async function fetchScopedContext(supabaseClient: any, userId: string, scope: string, month?: number, year?: number) {
    let query = supabaseClient
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: true });

    if (scope === 'month' && month && year) {
        const start = `${year}-${String(month).padStart(2, '0')}-01`;
        const end = `${year}-${String(month).padStart(2, '0')}-31`;
        query = query.gte('date', start).lte('date', end);
    } else if (scope === 'year' && year) {
        query = query.gte('date', `${year}-01-01`).lte('date', `${year}-12-31`);
    }

    const { data: transactions } = await query.limit(2000);

    const { data: goals } = await supabaseClient
        .from('v_goal_progress')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'active');

    const aggregations = aggregateFinancialData(transactions || []);

    return {
        aggregations,
        goals: goals || [],
        metadata: {
            scope,
            month,
            year,
            totalTransactions: transactions?.length || 0,
            dateRange: transactions?.length
                ? { first: transactions[0].date, last: transactions[transactions.length - 1].date }
                : null
        }
    };
}

function aggregateFinancialData(transactions: any[]) {
    const byYear: Record<string, any> = {};
    const byMonth: Record<string, any> = {};
    const byCategory: Record<string, number> = {};

    transactions.forEach(t => {
        if (t.is_internal_transfer) return;

        const date = new Date(t.date);
        const year = t.date.substring(0, 4);
        const month = t.date.substring(0, 7);
        const amount = Math.abs(Number(t.amount));

        if (!byYear[year]) {
            byYear[year] = { revenue: 0, expenses: 0, count: 0 };
        }
        if (t.type === 'CREDIT') byYear[year].revenue += amount;
        else byYear[year].expenses += amount;
        byYear[year].count++;

        if (!byMonth[month]) {
            byMonth[month] = { revenue: 0, expenses: 0 };
        }
        if (t.type === 'CREDIT') byMonth[month].revenue += amount;
        else byMonth[month].expenses += amount;

        if (t.type === 'DEBIT') {
            const cat = t.category || 'Outros';
            byCategory[cat] = (byCategory[cat] || 0) + amount;
        }
    });

    return { byYear, byMonth, byCategory };
}

function buildCompleteSystemPrompt(contextData: any, personalityPrompt: string, scope: string, month?: number, year?: number) {
    const { aggregations, goals, metadata } = contextData;
    const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2 });

    const scopeDescription = scope === 'month'
        ? `Foco: Mês ${month}/${year}`
        : scope === 'year'
            ? `Foco: Ano ${year}`
            : 'Foco: Histórico Completo';

    const annualSummary = Object.entries(aggregations.byYear)
        .map(([y, data]: [string, any]) =>
            `- **${y}**: Receitas R$ ${fmt(data.revenue)} | Despesas R$ ${fmt(data.expenses)} | Saldo R$ ${fmt(data.revenue - data.expenses)}`
        ).join('\n');

    const monthlyFocus = scope === 'month' && aggregations.byMonth[`${year}-${String(month).padStart(2, '0')}`]
        ? `### DADOS DO MÊS SELECIONADO (${month}/${year})
- Receitas: R$ ${fmt(aggregations.byMonth[`${year}-${String(month).padStart(2, '0')}`].revenue)}
- Despesas: R$ ${fmt(aggregations.byMonth[`${year}-${String(month).padStart(2, '0')}`].expenses)}
- Saldo: R$ ${fmt(aggregations.byMonth[`${year}-${String(month).padStart(2, '0')}`].revenue - aggregations.byMonth[`${year}-${String(month).padStart(2, '0')}`].expenses)}`
        : scope === 'month' ? `### DADOS DO MÊS SELECIONADO (${month}/${year})\n⚠️ Nenhuma transação encontrada para este período.` : '';

    const goalsSummary = goals.length > 0
        ? goals.map((g: any) =>
            `- ${g.icon} **${g.title}**: ${fmt(g.progress_percentage)}% (R$ ${fmt(g.current_amount)} de R$ ${fmt(g.target_amount)})`
        ).join('\n')
        : 'Nenhuma meta ativa.';

    return `${personalityPrompt}

Você é o Alpha advisor, assistente da Alpha Cash.

## CONTEXTO DA ANÁLISE
- **${scopeDescription}**
- Transações no escopo: ${metadata.totalTransactions}
- Abrangência real: ${metadata.dateRange ? `${metadata.dateRange.first} até ${metadata.dateRange.last}` : 'Sem dados'}

${monthlyFocus}

### Resumo Anual (Disponível no Contexto)
${annualSummary || 'Sem dados anuais no escopo.'}

### Metas Ativas
${goalsSummary}

## INSTRUÇÕES CRÍTICAS
1. Baseie-se APENAS nos dados acima para análises numéricas.
2. Respeite o ESCOPO selecionado. Se o usuário perguntar algo fora do escopo, avise que está focado em ${scopeDescription}.
3. Mantenha estritamente o tom de sua personalidade.
4. Use Markdown e Emojis para clareza.`;
}

async function loadConversationHistory(supabaseClient: any, conversationId: string, userId: string) {
    if (!conversationId) return [];

    const { data, error } = await supabaseClient
        .from('ai_conversations')
        .select('user_message, ai_response')
        .eq('conversation_id', conversationId)
        .eq('user_id', userId)
        .not('user_message', 'eq', '')
        .order('created_at', { ascending: true })
        .limit(15);

    if (error) {
        console.error('Error loading history:', error);
        return [];
    }
    return data || [];
}
