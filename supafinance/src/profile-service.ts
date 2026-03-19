import { geminiClient, preprocessTransactions } from './gemini-client';
import { supabaseAdmin as supabase } from './supabase';
import 'dotenv/config';

export interface DynamicQuestion {
    key: string;
    question: string;
    placeholder: string;
}

export async function generateBatchInBackground(userId: string, token?: string): Promise<void> {
    console.log(`🤖 [Profile Service] Gerando lote de perguntas dinâmicas (background) para o usuário ${userId}`);

    // Fetch recent transactions (60 days)
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Use token for RLS if provided
    const { createClient } = await import('@supabase/supabase-js');
    const userSupabase = token
        ? createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
            global: { headers: { Authorization: `Bearer ${token}` } }
        })
        : supabase;

    // Check if there are already pending questions
    const { count, error: countError } = await userSupabase
        .from('ai_questions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('status', 'pending');

    if (countError) {
        console.error('[Profile Service] Erro ao verificar perguntas pendentes:', countError);
    }
    if (count && count > 0) {
        console.log(`[Profile Service] Usuário ${userId} já possui ${count} perguntas pendentes. Ignorando batch.`);
        return;
    }

    const { data: transactions, error: transError } = await userSupabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false })
        .limit(200);

    if (transError) {
        console.error('[Profile Service] Erro ao buscar transações:', transError);
    }

    // Fetch existing profile insights and answered questions to avoid repetition
    const { data: profile } = await userSupabase
        .from('user_profiles')
        .select('ai_insights')
        .eq('user_id', userId)
        .single();

    const { data: answeredQuestions } = await userSupabase
        .from('ai_questions')
        .select('question')
        .eq('user_id', userId)
        .eq('status', 'answered');

    const existingInsights = profile?.ai_insights || {};
    const previouslyAsked = answeredQuestions ? answeredQuestions.map(q => q.question) : [];

    // Preprocess data for Gemini (optimized)
    const preprocessed = transactions ? preprocessTransactions(transactions, 'últimos 60 dias') : null;

    const prompt = `Analise os padrões financeiros recentes deste usuário e gere um ARRAY de 3 a 5 perguntas curtas e engajadoras para ajudá-lo a refinar seu perfil financeiro.

RESUMO FINANCEIRO RECENTE:
${preprocessed ? JSON.stringify(preprocessed.summary, null, 2) : 'Sem transações recentes.'}
Principais Gastos: ${preprocessed?.topExpenses.map(e => `${e.description} (R$ ${e.amount})`).join(', ') || 'Nenhum.'}

INSIGHTS JÁ COLETADOS (Não repita perguntas sobre estes temas):
${JSON.stringify(existingInsights, null, 2)}
Perguntas já respondidas: ${previouslyAsked.join(' | ')}

DIRETRIZ IMPORTANTE - LÓGICA HÍBRIDA DE PERGUNTAS:
Muitos gastos podem pertencer a categorias como Transporte, Restaurante, etc. 
Gere um MIX de perguntas variadas: 
1. Algumas perguntas DEVEM ser altamente contextuais, baseando-se DIRETAMENTE nos maiores gastos recentes (ex: "Notei que você gasta uma quantia significativa com Restaurantes, você pretende cozinhar mais no futuro ou gosta de manter esse estilo?").
2. Outras perguntas DEVEM ser mais abertas e voltadas para o longo prazo e estilo de vida (ex: "Qual a sua meta para a reserva de emergência?", "Como você imagina sua moradia ideal daqui a 5 anos?").

Não foque 100% apenas nas transações nem 100% no geral, mescle essas abordagens para manter o usuário interessado e captar todas as nuances.

REGRAS:
1. Retorne APENAS um objeto JSON válido com a propriedade "questions" contendo um array.
2. Cada pergunta deve ser uma string curta, clara, sem jargões complexos e ter um placeholder sugestivo.
3. Idioma: Português Brasileiro.

FORMATO DE SAÍDA ESPERADO:
{
  "questions": [
    {
      "key": "identificador_unico_snake_case",
      "question": "A pergunta aqui?",
      "placeholder": "Sugestão de resposta aqui..."
    }
  ]
}`;

    try {
        // Use the centralized GeminiClient
        interface BatchQuestionsResponse { questions: DynamicQuestion[] }
        const response = await geminiClient.generateJSON<BatchQuestionsResponse>(prompt, {
            temperature: 0.8,
            maxOutputTokens: 2048
        });

        const parsed = response.data;
        const generatedQuestions = parsed.questions || [];

        if (generatedQuestions.length === 0) {
            console.error('[Profile Service] Nenhuma pergunta retornada pela IA.');
            return;
        }

        // Prepare records for insertion
        const recordsToInsert = generatedQuestions.map(q => ({
            user_id: userId,
            question: q.question,
            placeholder: q.placeholder || 'Sua resposta...',
            status: 'pending' as const
        }));

        // Insert into ai_questions table
        const { error: insertError } = await userSupabase
            .from('ai_questions')
            .insert(recordsToInsert);

        if (insertError) {
            console.error('[Profile Service] Erro ao salvar perguntas no banco:', insertError);
        } else {
            console.log(`[Profile Service] Obteve e salvou ${recordsToInsert.length} perguntas pendentes.`);
        }

    } catch (error: any) {
        console.error('[Profile Service] Erro ao gerar lote de perguntas via GeminiClient:', error);
    }
}

export async function getNextDynamicQuestion(userId: string, token?: string): Promise<DynamicQuestion | null> {
    const { createClient } = await import('@supabase/supabase-js');
    const userSupabase = token
        ? createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
            global: { headers: { Authorization: `Bearer ${token}` } }
        })
        : supabase;

    // Fetch the oldest pending question for this user
    const { data: questions, error } = await userSupabase
        .from('ai_questions')
        .select('id, question, placeholder')
        .eq('user_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(1);

    if (error || !questions || questions.length === 0) {
        return null;
    }

    const q = questions[0];
    return {
        key: q.id, // Using DB ID as the key for subsequent patching
        question: q.question,
        placeholder: q.placeholder || ''
    };
}
