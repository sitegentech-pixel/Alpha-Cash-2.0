import { FastifyInstance } from 'fastify';
import { supabaseAdmin } from './supabase';
import { generateBatchInBackground, getNextDynamicQuestion } from './profile-service';

const db = supabaseAdmin;


const FALLBACK_QUESTIONS = [
    { key: 'reserva_emergencia', question: 'Qual é a sua meta para a reserva de emergência?', placeholder: 'Ex: Quero chegar a R$ 10.000...' },
    { key: 'objetivo_principal', question: 'Qual é o seu principal objetivo financeiro este ano?', placeholder: 'Ex: Comprar um carro, viajar, sair das dívidas...' },
    { key: 'maior_dificuldade', question: 'Qual a sua maior dificuldade ao cuidar do dinheiro hoje?', placeholder: 'Ex: Evitar compras por impulso, sobrar dinheiro...' },
    { key: 'estilo_investidor', question: 'Você se considera mais conservador, moderado ou arrojado para investimentos?', placeholder: 'Ex: Conservador, não gosto de arriscar...' },
    { key: 'planejamento_aposentadoria', question: 'Você já começou a montar um plano para a sua independência financeira?', placeholder: 'Ex: Sim, invisto um pouco todo mês. / Não, ainda não consigo...' }
];

export default async function profileRoutes(fastify: FastifyInstance) {

    // Todas as rotas abaixo requerem o Hook de Autenticação Global já registrado no server.ts

    // GET /me - Buscar perfil do usuário
    fastify.get('/me', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const token = (request as any).supabaseToken;

            const { data: profile, error } = await db
                .from('user_profiles')
                .select('*')
                .eq('user_id', userId)
                .single();

            if (error && error.code !== 'PGRST116') { // PGRST116 é "not found"
                throw error;
            }

            // Se não existir, retorna perfil vazio
            if (!profile) {
                return {
                    success: true,
                    profile: {
                        user_id: userId,
                        ai_insights: {},
                        last_engagement_date: null
                    }
                };
            }

            return { success: true, profile };
        } catch (error: any) {
            return reply.code(error.message?.includes('Token') ? 401 : 500).send({ error: error.message });
        }
    });

    // GET /generate-question - Obter a próxima pergunta proativa pendente
    fastify.get('/generate-question', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const token = (request as any).supabaseToken;

            const question = await getNextDynamicQuestion(userId, token);

            if (question) {
                return { success: true, question };
            }

            // Se não tem pergunta pendente, dispara a geração em background e retorna fallback por enquanto
            generateBatchInBackground(userId, token).catch(e => console.error('[Background Batch Error]', e));

            // Fetch previously answered questions to avoid repeating fallbacks
            const { data: answered } = await db
                .from('ai_questions')
                .select('question')
                .eq('user_id', userId)
                .eq('status', 'answered');

            const answeredTexts = answered ? answered.map(q => q.question) : [];
            const availableFallbacks = FALLBACK_QUESTIONS.filter(fq => !answeredTexts.includes(fq.question));

            // Randomly select one available fallback, or just the first one if all used (unlikely)
            const fallback = availableFallbacks.length > 0
                ? availableFallbacks[Math.floor(Math.random() * availableFallbacks.length)]
                : FALLBACK_QUESTIONS[0];

            return {
                success: true,
                question: fallback
            };
        } catch (error: any) {
            console.error('[profile-routes GET /generate-question] Erro:', error);
            return reply.code(error.message?.includes('Token') ? 401 : 500).send({ error: error.message });
        }
    });

    // POST /generate-background - Acionamento proativo para geração de perguntas
    fastify.post('/generate-background', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const token = (request as any).supabaseToken;

            // Trigger assíncrono para geração do lote
            generateBatchInBackground(userId, token).catch(e => console.error('[Background Batch Error]', e));

            return { success: true, message: 'Geração em background iniciada.' };
        } catch (error: any) {
            console.error('[profile-routes POST /generate-background] Erro:', error);
            return reply.code(error.message?.includes('Token') ? 401 : 500).send({ error: error.message });
        }
    });

    // PATCH /answer-question/:id - Salvar resposta e atualizar status para 'answered'
    fastify.patch<{ Params: { id: string }, Body: { answer: string } }>('/answer-question/:id', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const token = (request as any).supabaseToken;
            const questionId = request.params.id;
            const { answer } = request.body;

            const fallbackKeys = FALLBACK_QUESTIONS.map(f => f.key);
            if (fallbackKeys.includes(questionId)) {
                const fallbackQ = FALLBACK_QUESTIONS.find(f => f.key === questionId);
                const { error: insertError } = await db
                    .from('ai_questions')
                    .insert([{
                        user_id: userId,
                        question: fallbackQ?.question || 'Pergunta não encontrada',
                        answer: answer,
                        status: 'answered'
                    }]);

                if (insertError) throw insertError;
            } else {
                const { error: updateError } = await db
                    .from('ai_questions')
                    .update({ answer, status: 'answered', updated_at: new Date().toISOString() })
                    .eq('id', questionId)
                    .eq('user_id', userId);

                if (updateError) throw updateError;
            }

            // Atualizar o engagement date em user_profiles
            await db
                .from('user_profiles')
                .upsert({ user_id: userId, last_engagement_date: new Date().toISOString() }, { onConflict: 'user_id' });

            return { success: true };
        } catch (error: any) {
            console.error('[profile-routes PATCH /answer-question] Erro:', error);
            return reply.code(error.message?.includes('Token') ? 401 : 500).send({ error: error.message });
        }
    });

    // GET /history - Buscar histórico di perguntas da IA (pendentes ou respondidas)
    fastify.get('/history', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const token = (request as any).supabaseToken;

            const { data, error } = await db
                .from('ai_questions')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: false });

            if (error) throw error;
            return { success: true, history: data };
        } catch (error: any) {
            console.error('[profile-routes GET /history] Erro:', error);
            return reply.code(error.message?.includes('Token') ? 401 : 500).send({ error: error.message });
        }
    });

    // PATCH /history/:id - Editar historico respondido
    fastify.patch<{ Params: { id: string }, Body: { answer: string } }>('/history/:id', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const token = (request as any).supabaseToken;
            const questionId = request.params.id;
            const { answer } = request.body;

            const { error: updateError } = await db
                .from('ai_questions')
                .update({ answer, updated_at: new Date().toISOString() })
                .eq('id', questionId)
                .eq('user_id', userId);

            if (updateError) throw updateError;
            return { success: true };
        } catch (error: any) {
            console.error('[profile-routes PATCH /history/:id] Erro:', error);
            return reply.code(error.message?.includes('Token') ? 401 : 500).send({ error: error.message });
        }
    });

    // PATCH /me - Atualizar insights ou data de engajamento
    fastify.patch<{
        Body: {
            ai_insights?: Record<string, any>;
            update_engagement_date?: boolean;
            full_name?: string;
        }
    }>('/me', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            const token = (request as any).supabaseToken;

            const { ai_insights, update_engagement_date, full_name } = request.body;

            // Buscar perfil atual
            const { data: currentProfile, error: fetchError } = await db
                .from('user_profiles')
                .select('ai_insights, full_name')
                .eq('user_id', userId)
                .single();

            if (fetchError && fetchError.code !== 'PGRST116') {
                throw fetchError;
            }

            let mergedInsights = currentProfile?.ai_insights || {};
            if (ai_insights) {
                mergedInsights = { ...mergedInsights, ...ai_insights };
            }

            const updateData: any = {
                ai_insights: mergedInsights,
                updated_at: new Date().toISOString()
            };

            if (full_name !== undefined) {
                updateData.full_name = full_name;
            }

            if (update_engagement_date) {
                updateData.last_engagement_date = new Date().toISOString();
            }

            const { data: updatedProfile, error } = await db
                .from('user_profiles')
                .upsert({ user_id: userId, ...updateData }, { onConflict: 'user_id' })
                .select()
                .single();

            if (error) {
                console.error('[profile-routes PATCH] Erro no Supabase Upsert:', error);
                throw error;
            }

            return { success: true, profile: updatedProfile };
        } catch (error: any) {
            console.error('[profile-routes PATCH] Erro pego no outer catch:', error);
            return reply.code(error.message?.includes('Token') ? 401 : 500).send({ error: error.message });
        }
    });
}
