import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { geminiClient } from './gemini-client';
import { AI_PERSONALITIES } from './ai-personalities';
import { supabaseAdmin } from './supabase';

// Always use supabaseAdmin in route handlers — service_role bypasses RLS,
// security is enforced at app layer by filtering with userId from JWT.
const db = supabaseAdmin;
import crypto from 'crypto';
import { buildDynamicPrompt, PromptConfig } from './prompt-builder';
import { FunctionDeclaration, SchemaType } from '@google/generative-ai';
import { getAllTransactions, getTransactionsByPeriod, getTopExpenses, getMonthlySummary, getExpensePrediction } from './ai-data-functions';
import { buildLearningsContext, recordResponseLengthPreference } from './ai-learning-service';
import { generateDeepDiveQuestions, DeepDiveQuestion, getQuotaInfo, QUOTA_CONFIG, saveQuestionsToHistory, updateQuota, generateQuestionHash } from './deep-dive-analyzer';
import { checkDeepDiveDailyLimit } from './lib/redis';

const aiTools: FunctionDeclaration[] = [
    {
        name: "get_all_transactions",
        description: "Busca TODAS as transações do histórico completo do usuário. Use quando usuário pedir análise sem especificar período, como 'maiores gastos', 'analise minha situação', 'todo o histórico'",
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                include_summary: {
                    type: SchemaType.BOOLEAN,
                    description: "Se deve incluir resumo agregado por mês e categoria"
                }
            }
        }
    },
    {
        name: "get_transactions_by_period",
        description: "Busca transações de um período específico (mês, ano, range de datas). Use quando usuário especificar período como 'janeiro', '2025', 'últimos 3 meses'",
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                start_date: {
                    type: SchemaType.STRING,
                    description: "Data inicial no formato YYYY-MM-DD"
                },
                end_date: {
                    type: SchemaType.STRING,
                    description: "Data final no formato YYYY-MM-DD"
                },
                group_by: {
                    type: SchemaType.STRING,
                    format: "enum",
                    enum: ["month", "category", "beneficiary"],
                    description: "Como agrupar os resultados"
                }
            },
            required: ["start_date", "end_date"]
        }
    },
    {
        name: "get_top_expenses",
        description: "Busca maiores gastos do histórico. Use quando usuário perguntar 'maiores gastos', 'onde gastei mais', 'top despesas'",
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                limit: {
                    type: SchemaType.INTEGER,
                    description: "Quantos resultados retornar (padrão: 10)"
                },
                period: {
                    type: SchemaType.STRING,
                    description: "Período específico (opcional). Ex: '2025-01' para janeiro/2025"
                }
            }
        }
    },
    {
        name: "get_monthly_summary",
        description: "Busca resumo mensal agregado (receitas, despesas, saldo por mês). Use quando usuário perguntar 'quais meses gastei mais', 'comparar meses', 'análise mensal'",
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                year: {
                    type: SchemaType.INTEGER,
                    description: "Ano específico (opcional). Se não informado, busca todos os anos"
                }
            }
        }
    },
    {
        name: "get_expense_prediction",
        description: "Prevê os gastos do próximo mês usando média móvel ponderada e sazonalidade. Use quando usuário perguntar 'quanto vou gastar', 'previsão', 'próximo mês'",
        parameters: {
            type: SchemaType.OBJECT,
            properties: {}
        }
    }
];

export async function aiRoutes(app: FastifyInstance) {

    // Middleware de autenticação no Fastify
    app.addHook('preHandler', async (request, reply) => {
        // Se a rota é /ai/*, verificar autenticação
        if (request.url.startsWith('/ai/')) {
            // userId is expected to be set by a global authentication hook
            const userId = (request as any).userId;

            if (!userId) {
                console.error('❌ [FASTIFY] userId não encontrado no request. Autenticação falhou ou não foi aplicada.');
                return reply.code(401).send({ error: 'Unauthorized' });
            }
            console.log('✅ [FASTIFY] User ID:', userId);
        }
    });

    // POST /ai/conversations/new
    app.post('/ai/conversations/new', async (request: FastifyRequest, reply: FastifyReply) => {
        try {
            const userId = (request as any).userId;
            const { personality = 'pure' } = request.body as { personality?: string };

            console.log(`[Conversations/New] Criando manualmente nova conversa para persona: ${personality}`);

            // Finalizar conversas ativas
            await supabaseAdmin
                .from('ai_conversations')
                .update({
                    is_active: false,
                    ended_at: new Date().toISOString()
                })
                .eq('user_id', userId)
                .eq('is_active', true);

            const newConvId = crypto.randomUUID();

            const greetings: Record<string, string> = {
                pure: 'Olá! Como posso ajudar?',
                professor: 'Olá! 🎓 Sou seu Professor de Finanças. Como posso ajudar?',
                specialist: 'Olá! 📊 Sou Especialista em Investimentos. Qual análise você precisa?',
                friend: 'E aí! 😊 Tudo bem? O que tá rolando?',
                advisor: 'Olá! 🧭 Sou seu Conselheiro Financeiro. Vamos conversar?',
                analyst: 'Olá! 📈 Sou o Analista de Dados. Pronto para análise?',
                auditor: 'Olá! 🛡️ Sou o Auditor Fiscal. Vamos revisar seus registros?',
                coach: 'E aí! 💪 Sou seu Treinador Financeiro. Pronto para um desafio que vai mudar seus hábitos? Bora!',
                therapist: 'Olá! 🧠 Sou o Psicólogo Financeiro. Estou aqui para entender a relação com o seu dinheiro. Como você está se sentindo financeiramente?'
            };

            const greeting = greetings[personality] || greetings.pure;

            // Criar nova conversa com mensagem de boas-vindas
            const { error: insertError } = await supabaseAdmin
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
    app.get<{ Querystring: { id?: string } }>('/ai/conversations/latest', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const targetId = request.query.id;

            let query = db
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
                return { messages: [], conversationId: targetId || null };
            }

            // Get the target conversation_id or default to the most recent one overall
            const latestConversationId = targetId || conversations[conversations.length - 1].conversation_id;

            // Filter to only the target conversation thread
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

            const { error } = await db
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

    // DELETE /ai/conversations/:id - Marcar como deletado
    app.delete<{ Params: { id: string } }>('/ai/conversations/:id', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const { id } = request.params;
            console.log(`[AI-ROUTES DELETE] ID: ${id}, UserID: ${userId}`);

            const { error } = await db
                .from('ai_conversations')
                .update({ is_deleted: true })
                .eq('conversation_id', id)
                .eq('user_id', userId);

            if (error) throw error;

            return { success: true };
        } catch (error: any) {
            console.error('Error deleting conversation:', error);
            return reply.code(500).send({
                error: 'Failed to delete conversation',
                details: error.message
            });
        }
    });

    // DELETE /ai/conversations/batch - Excluir vários
    app.delete<{ Body: { ids: string[] } }>('/ai/conversations/batch', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const { ids } = request.body;

            if (!ids || !Array.isArray(ids) || ids.length === 0) {
                return reply.code(400).send({ error: 'IDs invalid' });
            }

            const { error } = await db
                .from('ai_conversations')
                .update({ is_deleted: true })
                .eq('user_id', userId)
                .in('conversation_id', ids);

            if (error) throw error;
            return { success: true };
        } catch (error: any) {
            console.error('Error batch deleting:', error);
            return reply.code(500).send({ error: 'Failed' });
        }
    });

    // PATCH /ai/conversations/:id/pin - Alternar fixado
    app.patch<{ Params: { id: string }, Body: { is_pinned: boolean } }>('/ai/conversations/:id/pin', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const { id } = request.params;
            const { is_pinned } = request.body;
            console.log(`[AI-ROUTES PIN] ID: ${id}, UserID: ${userId}, Pinned: ${is_pinned}`);

            const { error } = await db
                .from('ai_conversations')
                .update({ is_pinned })
                .eq('conversation_id', id)
                .eq('user_id', userId);

            if (error) throw error;

            return { success: true };
        } catch (error: any) {
            console.error('Error pinning conversation:', error);
            return reply.code(500).send({
                error: 'Failed to pin conversation',
                details: error.message
            });
        }
    });

    // PATCH /ai/conversations/:id/personality - Mudar personalidade
    app.patch<{ Params: { id: string }, Body: { personality: string } }>('/ai/conversations/:id/personality', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const id = request.params.id;
            const { personality } = request.body;

            const greetings: Record<string, string> = {
                pure: 'Olá! Como posso ajudar?',
                professor: 'Olá! 🎓 Sou seu Professor de Finanças. Como posso ajudar?',
                specialist: 'Olá! 📊 Sou Especialista em Investimentos. Qual análise você precisa?',
                friend: 'E aí! 😊 Tudo bem? O que tá rolando?',
                advisor: 'Olá! 🧭 Sou seu Conselheiro Financeiro. Vamos conversar?',
                analyst: 'Olá! 📈 Sou o Analista de Dados. Pronto para análise?',
                auditor: 'Olá! 🛡️ Sou o Auditor Fiscal. Vamos revisar seus registros?',
                coach: 'E aí! 💪 Sou seu Treinador Financeiro. Pronto para um desafio que vai mudar seus hábitos? Bora!',
                therapist: 'Olá! 🧠 Sou o Psicólogo Financeiro. Estou aqui para entender a relação com o seu dinheiro. Como você está se sentindo financeiramente?'
            };

            const greeting = greetings[personality] || greetings.pure;

            const { error } = await db
                .from('ai_conversations')
                .update({
                    personality,
                    ai_response: greeting // Update the greeting as well
                })
                .eq('user_id', userId)
                .eq('conversation_id', id)
                .eq('user_message', ''); // Only update if it's the initial greeting (empty user message)

            if (error) throw error;
            return { success: true, greeting };
        } catch (error: any) {
            console.error('Error updating personality:', error);
            return reply.code(500).send({ error: 'Failed' });
        }
    });

    // GET /ai/chat/config
    app.get('/ai/chat/config', async (request: FastifyRequest, reply: FastifyReply) => {
        try {
            const userId = (request as any).userId;
            const { data, error } = await db
                .from('user_profiles')
                .select('chat_config')
                .eq('user_id', userId)
                .single();

            if (error) throw error;

            return data.chat_config || { personality: 'pure', capabilities: [], autoAnalyze: true };
        } catch (error: any) {
            console.error('Error fetching chat config:', error);
            return reply.code(500).send({ error: 'Failed' });
        }
    });

    // POST /ai/chat/config
    app.post<{ Body: { personality: string, capabilities: string[], autoAnalyze: boolean } }>('/ai/chat/config', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const config = request.body;

            const { error } = await db
                .from('user_profiles')
                .update({ chat_config: config })
                .eq('user_id', userId);

            if (error) throw error;

            return { success: true };
        } catch (error: any) {
            console.error('Error saving chat config:', error);
            return reply.code(500).send({ error: 'Failed' });
        }
    });

    // GET /ai/conversations
    app.get('/ai/conversations', async (request: FastifyRequest, reply: FastifyReply) => {
        try {
            const userId = (request as any).userId;

            const { data: conversations, error } = await db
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
            const { message, conversationId, personality, scope = 'none', month, year } = request.body;

            if (!conversationId) {
                console.warn(`[Chat] Tentativa de chat sem conversationId (User: ${userId})`);
                return reply.code(400).send({ error: 'Conversation ID missing' });
            }

            // Verificar cota Gemini antes de chamar a API
            const quota = await app.checkGeminiQuota(userId);
            if (!quota.allowed) {
                return reply.code(429).send({
                    error: 'quota_exceeded',
                    message: 'Limite de análises atingido',
                    retryAfter: quota.retryAfter,
                    remaining: quota.remaining,
                });
            }

            console.log(`[Chat] Incoming | ID: ${conversationId} | Persona: ${personality} | Scope (Requested): ${scope}`);

            // 1. Load conversation history
            const history = await loadConversationHistory(db, conversationId, userId);

            // 2. Fetch basic user profile 
            const { data: profile } = await db
                .from('user_profiles')
                .select('*')
                .eq('user_id', userId)
                .single();

            // 3. Setup Personality & System Instruction
            const fallbackPersonality = profile?.chat_config?.personality || 'pure';
            let personalityKey = personality || fallbackPersonality;
            if (personalityKey !== 'pure' && !AI_PERSONALITIES[personalityKey as keyof typeof AI_PERSONALITIES]) {
                personalityKey = 'pure';
            }

            const userNameIntro = profile?.full_name || 'Usuário';
            const dataContextString = `- **Nome**: ${userNameIntro}\n`;
            const capabilities = profile?.chat_config?.capabilities || [];

            // Buscar aprendizados do usuário para injetar no prompt
            const learningsContext = await buildLearningsContext(userId);

            const sysConfig: PromptConfig = {
                personality: personalityKey,
                capabilities,
                period: null,
                userData: dataContextString,
                learningsContext,
            };

            const systemInstruction = buildDynamicPrompt(sysConfig);

            // 4. Build message array for Gemini 
            let contents: any[] = history
                ?.filter((h: any) => h.user_message && h.ai_response)
                .flatMap((h: any) => [
                    { role: 'user', parts: [{ text: h.user_message }] },
                    { role: 'model', parts: [{ text: h.ai_response }] }
                ]) || [];

            contents.push({ role: 'user', parts: [{ text: message }] });

            // 5. Call Gemini iteratively to handle Function Calling
            let tokensUsedTotal = 0;
            let finalResponseText = '';
            let loopCount = 0;

            while (loopCount < 5) { // Prevent infinite loops
                const analysis = await geminiClient.generate(contents, {
                    temperature: 0.7,
                    maxOutputTokens: 2048,
                    timeoutMs: 30000,
                    systemInstruction,
                    tools: [{ functionDeclarations: aiTools }]
                });

                tokensUsedTotal += analysis.tokensUsed;

                if (analysis.functionCalls && analysis.functionCalls.length > 0) {
                    const functionCall = analysis.functionCalls[0];
                    console.log('🔧 IA chamou função:', functionCall.name, functionCall.args);

                    let functionResponse: any;
                    try {
                        switch (functionCall.name) {
                            case 'get_all_transactions':
                                functionResponse = await getAllTransactions(userId);
                                break;
                            case 'get_transactions_by_period':
                                functionResponse = await getTransactionsByPeriod(userId, functionCall.args.start_date, functionCall.args.end_date, functionCall.args.group_by);
                                break;
                            case 'get_top_expenses':
                                functionResponse = await getTopExpenses(userId, functionCall.args.limit || 10, functionCall.args.period);
                                break;
                            case 'get_monthly_summary':
                                functionResponse = await getMonthlySummary(userId, functionCall.args.year);
                                break;
                            case 'get_expense_prediction':
                                functionResponse = await getExpensePrediction(userId);
                                break;
                            default:
                                functionResponse = { error: 'Função desconhecida' };
                        }
                    } catch (e: any) {
                        functionResponse = { error: e.message };
                    }

                    console.log('✅ Função executada, dados retornados');

                    // Add AI model's native content object (preserves thought_signature)
                    if (analysis.candidateContent) {
                        contents.push(analysis.candidateContent);
                    } else {
                        contents.push({ role: 'model', parts: [{ functionCall }] });
                    }

                    // Add the function response back
                    contents.push({
                        role: 'function',
                        parts: [{
                            functionResponse: {
                                name: functionCall.name,
                                response: functionResponse
                            }
                        }]
                    });

                    loopCount++;
                } else {
                    finalResponseText = analysis.text;
                    break;
                }
            }

            // 6. Detect Context Needs for the UI Card
            const parsedResponse = parseAIResponse(finalResponseText, { transactions: [] });

            // 6. Save conversation entry
            await db
                .from('ai_conversations')
                .insert({
                    conversation_id: conversationId,
                    user_id: userId,
                    user_message: message,
                    ai_response: parsedResponse.question,
                    needs_context: parsedResponse.needsContext,
                    context_type: parsedResponse.contextType,
                    context_data: parsedResponse.contextData,
                    personality: personalityKey,
                    scope,
                    tokens_used: tokensUsedTotal,
                    created_at: new Date().toISOString()
                });

            // 7. Registrar uso do Gemini (fire-and-forget)
            supabaseAdmin
                .from('gemini_usage')
                .insert({ tenant_id: userId, endpoint: 'chat', tokens_used: tokensUsedTotal })
                .then(({ error }) => { if (error) console.error('[gemini_usage] insert failed:', error.message); });

            // 8. Registrar preferência de comprimento de resposta (memória)
            recordResponseLengthPreference(userId, finalResponseText).catch(() => { });

            return {
                response: parsedResponse.question,
                needsContext: parsedResponse.needsContext,
                contextType: parsedResponse.contextType,
                contextData: parsedResponse.contextData,
                personality: personalityKey,
                tokensUsed: tokensUsedTotal,
                modelUsed: 'gemini-flash-latest'
            };
        } catch (error: any) {
            console.error('AI Chat Error:', error);
            return reply.code(500).send({
                error: 'Falha na análise',
                details: error.message
            });
        }
    });

    /**
     * Endpoint de Deep Dive (otimizado para histórico completo e cota semanal/diária)
     */
    app.get('/ai/deep-dive/questions', async (request: FastifyRequest, reply: FastifyReply) => {
        const userId = (request as any).userId;

        if (!userId) {
            return reply.code(401).send({ error: 'Unauthorized' });
        }

        // Verificar limite diário (Upstash Redis)
        const daily = await checkDeepDiveDailyLimit(userId);
        if (!daily.allowed) {
            return reply.code(429).send({
                error: 'daily_limit',
                message: 'Limite de 10 análises diárias atingido',
                used: daily.used,
                limit: daily.limit,
            });
        }

        // Verificar cota Gemini
        const quota = await app.checkGeminiQuota(userId);
        if (!quota.allowed) {
            return reply.code(429).send({
                error: 'quota_exceeded',
                message: 'Limite de análises atingido',
                retryAfter: quota.retryAfter,
                remaining: quota.remaining,
            });
        }

        try {
            console.log('🔍 Deep Dive requisitado para user:', userId);

            const startTime = Date.now();

            // Gerar perguntas (já respeita cota e histórico)
            const questions = await generateDeepDiveQuestions(userId);

            const elapsedTime = Date.now() - startTime;

            // Buscar info de cota para retornar ao frontend
            const quotaInfo = await getQuotaInfo(userId);

            console.log(`✅ ${questions.length} perguntas geradas em ${elapsedTime}ms`);

            // ✅ VALIDAR resposta antes de enviar
            const validatedQuestions = questions.map((q: DeepDiveQuestion) => ({
                id: q.question_id || q.id || crypto.randomUUID(),
                question: q.question_text || q.question || '',
                needsContext: q.needsContext ?? true,
                contextType: q.question_type || q.contextType || 'unknown',
                contextData: {
                    transactions: Array.isArray(q.context_data?.transactions)
                        ? q.context_data.transactions
                        : (Array.isArray(q.contextData?.transactions) ? q.contextData.transactions : []),
                    summary: {
                        total_amount: q.context_data?.summary?.total_amount || q.contextData?.summary?.total || 0,
                        count: q.context_data?.summary?.count || q.contextData?.summary?.count || 0,
                        months: Array.isArray(q.context_data?.summary?.months)
                            ? q.context_data.summary.months
                            : (Array.isArray(q.contextData?.summary?.months) ? q.contextData.summary.months : []),
                        avg_amount: q.context_data?.summary?.avg_amount || q.contextData?.summary?.avgAmount || null
                    }
                }
            }));

            return reply.send({
                questions: validatedQuestions,
                total: validatedQuestions.length,
                quota: {
                    mode: QUOTA_CONFIG.MODE,
                    used: quotaInfo.used,
                    limit: quotaInfo.limit,
                    available: quotaInfo.available,
                    next_reset: quotaInfo.nextReset,
                    can_ask_more: quotaInfo.canAsk
                },
                usage: {
                    used: daily.used,
                    limit: daily.limit,
                    remaining: daily.remaining,
                },
                generated_at: new Date().toISOString(),
                analysis_time_ms: elapsedTime
            });

        } catch (error: any) {
            console.error('❌ Erro no Deep Dive:', error);
            return reply.code(500).send({
                error: error.message,
                questions: [],
                total: 0
            });
        }
    });

    /**
     * Salvar resposta do usuário (Deep Dive Modal)
     */
    app.post<{ Body: { question_id: string, question?: string, answer: string, context_type: string, transaction_ids: string[] } }>('/ai/deep-dive/answer', async (request, reply) => {
        const userId = (request as any).userId;
        const { question_id, answer, context_type, transaction_ids } = request.body;

        try {
            // Em vez de salvar em ai_learnings, salvamos em ai_questions
            // que é a tabela lida pelo painel "Histórico de Análises" e pela IA no prompt
            const { data: qData, error } = await db
                .from('ai_questions')
                .upsert({
                    id: question_id,
                    user_id: userId,
                    question: request.body.question || `Pergunta sobre o perfil financeiro (${context_type})`,
                    answer: answer,
                    status: 'answered',
                    updated_at: new Date().toISOString()
                }, { onConflict: 'id' })
                .select()
                .single();

            if (error) {
                console.error('❌ Erro no upsert de ai_questions:', error);
                throw error;
            }

            console.log('✅ Resposta salva no Histórico de Análises:', qData?.id);

            // Registrar na cota e histórico para não perguntar de novo
            const questionHash = generateQuestionHash(context_type || 'unknown', transaction_ids || []);
            await saveQuestionsToHistory(userId, [{
                question_hash: questionHash,
                question_type: context_type || 'unknown',
                question_text: request.body.question || '',
                context_data: { transactions: transaction_ids?.map((id: string) => ({ id })) || [], summary: {} } as any
            }]);
            await updateQuota(userId, 1);

            // Atualizar o engagement date em user_profiles
            await db
                .from('user_profiles')
                .upsert({ user_id: userId, last_engagement_date: new Date().toISOString() }, { onConflict: 'user_id' });

            return reply.send({
                success: true,
                learning_id: qData?.id
            });
        } catch (error: any) {
            console.error('❌ Erro ao salvar resposta:', error);
            return reply.code(500).send({ error: error.message });
        }
    });

}
// FUNÇÕES AUXILIARES DO CHAT DE IA
// ==========================================

// OBSERVAÇÃO: As funções fetchScopedContext, aggregateFinancialData e detectScope não 
// são mais necessárias na v2 (que usa function calling), mas foram mantidas caso outras
// partes do sistema precisem.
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

    const { data: profile } = await supabaseClient
        .from('user_profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

    const { data: answeredQuestions } = await supabaseClient
        .from('ai_questions')
        .select('question, answer')
        .eq('user_id', userId)
        .eq('status', 'answered');

    const aggregations = aggregateFinancialData(transactions || []);

    return {
        aggregations,
        transactions: transactions || [],
        goals: goals || [],
        profile: profile || null,
        answeredQuestions: answeredQuestions || [],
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

function detectScope(message: string): boolean {
    const textLower = message.toLowerCase();
    // Verifica palavras-chave que indicam intenção de análise financeira
    const analysisKeywords = [
        'gasto', 'gastos', 'receita', 'receitas', 'renda', 'ganho', 'ganhos',
        'salario', 'salário', 'saldo', 'total', 'soma', 'dinheiro',
        'pix', 'compra', 'compras', 'pagamento', 'pagamentos', 'transferência', 'transferencia',
        'analise', 'análise', 'resumo', 'relatorio', 'relatório',
        'mes', 'mês', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
        'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
        'alimentação', 'transporte', 'lazer', 'uber', 'ifood', 'caro', 'barato'
    ];

    return analysisKeywords.some(keyword => textLower.includes(keyword));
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

// ==========================================
// FUNÇÕES DE CONTEXTO DE IA
// ==========================================

interface AIQuestion {
    question: string;
    needsContext: boolean;
    contextType?: 'transactions' | 'categories' | 'trends';
    contextData?: any;
}

function parseAIResponse(aiResponse: string, userData: any): AIQuestion {
    const response: AIQuestion = {
        question: aiResponse,
        needsContext: false
    };

    // A IA agora deve explicitamente querer mostrar o contexto usando a tag
    if (aiResponse.includes('[SHOW_CONTEXT]')) {
        response.needsContext = true;

        // Remove a tag da resposta final mostrada ao usuário
        response.question = aiResponse.replace(/\[SHOW_CONTEXT\]/g, '').trim();

        response.contextType = detectContextType(response.question);
        response.contextData = extractContextData(response.question, userData);

        // Se não conseguiu extrair exemplos, desativa o contexto para não bugar a UI
        if (!response.contextData || response.contextData.examples.length === 0) {
            response.needsContext = false;
        }
    }

    return response;
}

function detectContextType(question: string): 'transactions' | 'categories' | 'trends' {
    if (/pix|transferência|pagamento|compra/i.test(question)) {
        return 'transactions';
    }
    if (/categoria|tipo de gasto/i.test(question)) {
        return 'categories';
    }
    return 'trends';
}

function extractContextData(question: string, userData: any): any {
    const textLower = question.toLowerCase();

    // Tenta encontrar um valor mencionado, removendo os pontos de milhar para parse correto
    const valueMatch = question.match(/R\$\s*(\d+)[.,]?(\d*)/i);
    const minValue = valueMatch ? parseFloat(valueMatch[1].replace(/\./g, '')) : null;

    const transactionTypes = {
        pix: textLower.includes('pix'),
        transfer: textLower.includes('transferência'),
        purchase: textLower.includes('compra')
    };

    let relevantTransactions = (userData.transactions || []).filter((t: any) => {
        if (t.is_internal_transfer) return false;

        // Se a IA citou um valor mínimo, tenta filtrar transações acima desse valor (ou próximas)
        if (minValue && Math.abs(t.amount) < minValue * 0.8) {
            return false;
        }

        if (transactionTypes.pix && !t.description.toLowerCase().includes('pix')) {
            return false;
        }

        return true;
    });

    // Se nenhuma transação restrita foi encontrada (ex: a IA está falando de forma genérica 
    // ou arredondou valores), faz fallback ordenando pelas maiores transações do período.
    if (relevantTransactions.length === 0) {
        relevantTransactions = (userData.transactions || []).filter((t: any) => !t.is_internal_transfer);
        relevantTransactions.sort((a: any, b: any) => Math.abs(b.amount) - Math.abs(a.amount));
    }

    if (relevantTransactions.length === 0) return null;

    return {
        total: relevantTransactions.length,
        examples: relevantTransactions.slice(0, 5).map((t: any) => ({
            date: t.date,
            description: t.description,
            amount: t.amount,
            beneficiary: t.beneficiary || extractBeneficiaryFromDescription(t.description)
        })),
        hasMore: relevantTransactions.length > 5
    };
}

function extractBeneficiaryFromDescription(description: string): string {
    const patterns = [
        /pix (?:enviado )?(?:para|p\/) (.+?)(?:\s*-|$)/i,
        /transferência (?:para|p\/) (.+?)(?:\s*-|$)/i,
        /pagamento (?:para|p\/) (.+?)(?:\s*-|$)/i
    ];

    for (const pattern of patterns) {
        const match = description.match(pattern);
        if (match) {
            return match[1].trim();
        }
    }

    const words = description.split(/\s+/);
    return words.slice(1, 4).join(' ');
}

