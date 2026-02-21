import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { geminiClient } from '@/lib/gemini-client';
import { AI_PERSONALITIES } from '@/lib/ai-personalities';
import fs from 'fs';
import path from 'path';

function writeLog(msg: string) {
    try {
        fs.appendFileSync(path.join(process.cwd(), 'ai_debug.txt'), new Date().toISOString() + ' - CHAT ROUTE - ' + msg + '\n');
    } catch (e) { }
}

interface ChatRequest {
    message: string;
    conversationId: string;
    personality: string;
    scope?: 'month' | 'year' | 'all';
    month?: number;
    year?: number;
}

export async function POST(req: NextRequest) {
    try {
        const body: ChatRequest = await req.json();
        const { message, conversationId, personality, scope = 'all', month, year } = body;

        if (!conversationId) {
            writeLog('Conversation ID missing');
            console.warn('[Chat] Tentativa de chat sem conversationId');
            return NextResponse.json({ error: 'Conversation ID missing' }, { status: 400 });
        }

        const supabase = await createClient();

        console.log(`[Chat] Incoming | ID: ${conversationId} | Persona: ${personality} | Scope: ${scope}`);

        // 0. Get Authenticated User
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            writeLog('Unauthorized: ' + JSON.stringify(authError));
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // 1. Fetch complete financial context with scope filtering
        const contextData = await fetchScopedContext(supabase, user.id, scope, month, year);

        // 2. Load conversation history (STRICT isolation by ID)
        const history = await loadConversationHistory(supabase, conversationId, user.id);

        // 3. Setup Personality with Fallback
        const personalityKey = (personality && AI_PERSONALITIES[personality as keyof typeof AI_PERSONALITIES])
            ? personality
            : 'professor';

        const personalityPrompt = AI_PERSONALITIES[personalityKey as keyof typeof AI_PERSONALITIES].systemPrompt;
        const systemPrompt = buildCompleteSystemPrompt(contextData, personalityPrompt, scope, month, year);

        console.log(`[Chat] Prompt construído para persona: ${personalityKey}`);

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
                user_id: user.id,
                user_message: message,
                ai_response: analysis.text,
                personality: personalityKey,
                scope,
                tokens_used: analysis.tokensUsed,
                created_at: new Date().toISOString()
            });

        return NextResponse.json({
            response: analysis.text,
            personality: personalityKey,
            tokensUsed: analysis.tokensUsed,
            modelUsed: analysis.modelUsed
        });

    } catch (error: any) {
        writeLog('CATCH BLOCK ERROR: ' + (error?.stack || error?.message || JSON.stringify(error)));
        console.error('AI Chat Error:', error);
        return NextResponse.json(
            { error: 'Falha na análise', details: error.message },
            { status: 500 }
        );
    }
}

/**
 * Busca CONTEXTO filtrado por escopo
 */
async function fetchScopedContext(supabase: any, userId: string, scope: string, month?: number, year?: number) {
    let query = supabase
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

    // Todas as metas ativas (sempre relevantes)
    const { data: goals } = await supabase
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

/**
 * Agregador robusto de dados financeiros
 */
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

        // Por Ano
        if (!byYear[year]) {
            byYear[year] = { revenue: 0, expenses: 0, count: 0 };
        }
        if (t.type === 'CREDIT') byYear[year].revenue += amount;
        else byYear[year].expenses += amount;
        byYear[year].count++;

        // Por Mês
        if (!byMonth[month]) {
            byMonth[month] = { revenue: 0, expenses: 0 };
        }
        if (t.type === 'CREDIT') byMonth[month].revenue += amount;
        else byMonth[month].expenses += amount;

        // Por Categoria (Gastos)
        if (t.type === 'DEBIT') {
            const cat = t.category || 'Outros';
            byCategory[cat] = (byCategory[cat] || 0) + amount;
        }
    });

    return { byYear, byMonth, byCategory };
}

/**
 * Constrói o System Prompt completo com contexto e personalidade
 */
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

async function loadConversationHistory(supabase: any, conversationId: string, userId: string) {
    if (!conversationId) return [];

    const { data, error } = await supabase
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
