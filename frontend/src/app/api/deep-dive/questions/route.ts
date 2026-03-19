import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { generateDeepDiveQuestions, getQuotaInfo, QUOTA_CONFIG, DeepDiveQuestion } from '@/lib/api-logic/deep-dive-analyzer';
import crypto from 'crypto';

export async function GET(req: NextRequest) {
    try {
        const session = await getSessionToken();
        if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

        const userId = session.userId;

        // Verificar cota antes de gerar perguntas
        const quotaInfo = await getQuotaInfo(userId);
        if (!quotaInfo.canAsk) {
            const now = Date.now();
            const retryAfterSeconds = quotaInfo.nextReset
                ? Math.max(0, Math.floor((new Date(quotaInfo.nextReset).getTime() - now) / 1000))
                : 86400; // fallback: 24h

            return NextResponse.json({
                error: 'quota_exceeded',
                message: 'Limite de análises atingido',
                retryAfter: retryAfterSeconds,
                quota: {
                    mode: QUOTA_CONFIG.MODE,
                    used: quotaInfo.used,
                    limit: quotaInfo.limit,
                    available: 0,
                    next_reset: quotaInfo.nextReset,
                },
            }, { status: 429 });
        }

        const startTime = Date.now();

        const questions = await generateDeepDiveQuestions(userId);
        const elapsedTime = Date.now() - startTime;

        console.log(`✅ ${questions.length} perguntas geradas em ${elapsedTime}ms`);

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

        return NextResponse.json({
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
            generated_at: new Date().toISOString(),
            analysis_time_ms: elapsedTime
        });
    } catch (error: any) {
        console.error('[/api/deep-dive/questions]', error);
        return NextResponse.json({ error: error.message, questions: [], total: 0 }, { status: 500 });
    }
}
