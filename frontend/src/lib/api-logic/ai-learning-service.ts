import { supabaseAdmin as supabase } from './supabase-service';

export interface Learning {
    id: string;
    user_id: string;
    learning_type: 'preference' | 'pattern' | 'habit';
    learning_key: string;
    learning_value: Record<string, any>;
    confidence_score: number;
    times_observed: number;
    last_observed: string;
}

export async function getLearnings(userId: string, minConfidence = 0.6): Promise<Learning[]> {
    const { data, error } = await supabase
        .from('ai_learnings')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .gte('confidence_score', minConfidence)
        .order('confidence_score', { ascending: false });

    if (error) {
        console.error('[LearningService] Error fetching learnings:', error);
        return [];
    }

    return data || [];
}

export async function upsertLearning(
    userId: string,
    type: Learning['learning_type'],
    key: string,
    value: Record<string, any>
): Promise<void> {
    try {
        const { data: existing } = await supabase
            .from('ai_learnings')
            .select('id, times_observed')
            .eq('user_id', userId)
            .eq('learning_type', type)
            .eq('learning_key', key)
            .single();

        const timesObserved = (existing?.times_observed || 0) + 1;
        const confidence = Math.min(0.95, 0.5 + (Math.log(timesObserved + 1) / Math.log(20)) * 0.45);

        if (existing) {
            await supabase
                .from('ai_learnings')
                .update({
                    learning_value: value,
                    times_observed: timesObserved,
                    confidence_score: confidence,
                    last_observed: new Date().toISOString(),
                })
                .eq('id', existing.id);
        } else {
            await supabase
                .from('ai_learnings')
                .insert({
                    user_id: userId,
                    learning_type: type,
                    learning_key: key,
                    learning_value: value,
                    times_observed: 1,
                    confidence_score: 0.5,
                });
        }
    } catch (err) {
        console.error('[LearningService] Error upserting learning:', err);
    }
}

export async function recordResponseLengthPreference(userId: string, responseText: string): Promise<void> {
    const wordCount = responseText.split(/\s+/).length;
    const preference = wordCount < 80 ? 'short' : wordCount < 200 ? 'medium' : 'long';

    const { data: existing } = await supabase
        .from('ai_learnings')
        .select('learning_value, times_observed')
        .eq('user_id', userId)
        .eq('learning_type', 'preference')
        .eq('learning_key', 'response_length')
        .single();

    const history = existing?.learning_value?.history || [];
    const newHistory = [...history.slice(-9), preference];

    const counts = newHistory.reduce((acc: Record<string, number>, p: string) => {
        acc[p] = (acc[p] || 0) + 1;
        return acc;
    }, {});
    const dominant = Object.entries(counts).sort(([, a], [, b]) => (b as number) - (a as number))[0]?.[0] || preference;

    await upsertLearning(userId, 'preference', 'response_length', {
        preferred: dominant,
        history: newHistory,
        counts,
    });
}

export async function buildLearningsContext(userId: string): Promise<string> {
    const learnings = await getLearnings(userId, 0.6);

    const { data: answeredQuestions } = await supabase
        .from('ai_questions')
        .select('question, answer')
        .eq('user_id', userId)
        .eq('status', 'answered');

    if (!learnings.length && (!answeredQuestions || answeredQuestions.length === 0)) return '';

    const lines: string[] = ['## PREFERÊNCIAS APRENDIDAS DO USUÁRIO'];

    for (const l of learnings) {
        if (l.learning_type === 'preference' && l.learning_key === 'response_length') {
            const pref = l.learning_value.preferred;
            if (pref === 'short') {
                lines.push('- O usuário prefere respostas CURTAS e diretas. Seja conciso.');
            } else if (pref === 'long') {
                lines.push('- O usuário aprecia respostas DETALHADAS. Pode desenvolver mais.');
            }
        }

        if (l.learning_type === 'pattern' && l.learning_key === 'delivery_frequency') {
            lines.push(`- Padrão detectado: usuário pede delivery ~${l.learning_value.avg_per_week} x / semana.`);
        }

        if (l.learning_type === 'habit' && l.learning_key === 'paycheck_day') {
            lines.push(`- Salário cai por volta do dia ${l.learning_value.day_of_month} do mês.`);
        }
    }

    if (answeredQuestions && answeredQuestions.length > 0) {
        lines.push('');
        lines.push('## PERFIL FINANCEIRO DO USUÁRIO (Respostas do Deep Dive)');
        answeredQuestions.forEach(q => {
            lines.push(`- Pergunta respondida: "${q.question}" -> Resposta do usuário: "${q.answer}"`);
        });
    }

    return lines.join('\n');
}
