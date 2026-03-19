import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';
import { generateQuestionHash, saveQuestionsToHistory, updateQuota } from '@/lib/api-logic/deep-dive-analyzer';

export async function POST(req: NextRequest) {
    try {
        const session = await getSessionToken();
        if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

        const { question_id, question, answer, context_type, transaction_ids } = await req.json();
        const userId = session.userId;

        // Salvar em ai_questions (lido pelo histórico de análises e pela IA no prompt)
        const { data: qData, error } = await supabaseAdmin
            .from('ai_questions')
            .upsert({
                id: question_id,
                user_id: userId,
                question: question || `Pergunta sobre o perfil financeiro (${context_type})`,
                answer,
                status: 'answered',
                updated_at: new Date().toISOString()
            }, { onConflict: 'id' })
            .select()
            .single();

        if (error) {
            console.error('❌ Erro no upsert de ai_questions:', error);
            throw error;
        }

        // Registrar no histórico de perguntas feitas (anti-repetição)
        const questionHash = generateQuestionHash(context_type || 'unknown', transaction_ids || []);
        await saveQuestionsToHistory(userId, [{
            question_hash: questionHash,
            question_type: context_type || 'unknown',
            question_text: question || '',
            context_data: { transactions: (transaction_ids || []).map((id: string) => ({ id })), summary: {} } as any
        }]);
        await updateQuota(userId, 1);

        // Atualizar engagement date no perfil
        await supabaseAdmin
            .from('user_profiles')
            .upsert({ user_id: userId, last_engagement_date: new Date().toISOString() }, { onConflict: 'user_id' });

        return NextResponse.json({ success: true, learning_id: qData?.id });
    } catch (error: any) {
        console.error('[/api/deep-dive/answer]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
