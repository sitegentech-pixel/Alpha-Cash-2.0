import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { createClient } from '@/lib/supabase/server';
import { createHash } from 'crypto';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error('GEMINI_API_KEY não configurada');

const genAI = new GoogleGenerativeAI(apiKey);

interface ChatRequest {
    message: string;
    scope: 'month' | 'year' | 'all';
    month?: string;
    conversationId?: string;
}

export async function POST(req: NextRequest) {
    try {
        const body: ChatRequest = await req.json();
        const { message, scope, month, conversationId } = body;

        if (!message?.trim()) {
            return NextResponse.json({ error: 'Message is required' }, { status: 400 });
        }

        const supabase = await createClient();

        // 1. Fetch financial data (capped at 500)
        const financialData = await fetchFinancialData(supabase, scope, month);

        // 2. Load conversation history (last 10 messages)
        const history = await loadConversationHistory(supabase, conversationId);

        // 3. Check cache
        const cacheKey = generateCacheKey(message, financialData, history.length > 0);
        const cachedResponse = await checkCache(supabase, cacheKey);

        if (cachedResponse) {
            // Still save to conversation log even if cached
            const entryId = await saveConversationEntry(supabase, {
                conversationId: conversationId || crypto.randomUUID(),
                userMessage: message,
                aiResponse: cachedResponse.content,
                scope,
                month,
                tokensUsed: 0
            });

            return NextResponse.json({
                response: cachedResponse.content,
                fromCache: true,
                tokensUsed: 0,
                conversationId: conversationId || entryId,
                entryId
            });
        }

        // 4. Build full prompt with context + history
        const systemPrompt = buildSystemPrompt(financialData, scope);
        const conversationContext = history
            .map((h: { user_message: string; ai_response: string }) => `Usuário: ${h.user_message}\nAssistente: ${h.ai_response}`)
            .join('\n\n');

        const fullPrompt = conversationContext.length > 0
            ? `${systemPrompt}\n\n## Histórico da Conversa:\n${conversationContext}\n\n## Nova Pergunta do Usuário:\n${message}`
            : `${systemPrompt}\n\nPergunta do usuário: ${message}`;

        // 5. Call Gemini (multi-model fallback + retry)
        const analysis = await callGeminiWithFallback(fullPrompt);

        // 6. Save cache (only for non-contextual questions)
        if (history.length === 0) {
            await saveToCache(supabase, cacheKey, analysis);
        }

        // 7. Save conversation entry
        const activeConversationId = conversationId || crypto.randomUUID();
        const entryId = await saveConversationEntry(supabase, {
            conversationId: activeConversationId,
            userMessage: message,
            aiResponse: analysis.text,
            scope,
            month,
            tokensUsed: analysis.tokensUsed
        });

        return NextResponse.json({
            response: analysis.text,
            fromCache: false,
            tokensUsed: analysis.tokensUsed,
            modelUsed: analysis.modelUsed,
            conversationId: activeConversationId,
            entryId
        });
    } catch (error: any) {
        console.error('AI Chat Error:', error);

        // Specific 429 handling — return structured error for frontend
        if (error.status === 429 || error.message?.includes('429') || error.message?.includes('quota')) {
            const retryMatch = error.message?.match(/retry in ([\d.]+)s/);
            const retryAfter = retryMatch ? Math.ceil(parseFloat(retryMatch[1])) : 60;

            return NextResponse.json({
                error: 'Limite de análises atingido. Tente novamente em alguns minutos.',
                errorType: 'QUOTA_EXCEEDED',
                retryAfter
            }, { status: 429 });
        }

        return NextResponse.json(
            { error: 'Falha na análise', details: error.message },
            { status: 500 }
        );
    }
}

// ========================
// Financial Data Fetching
// ========================

async function fetchFinancialData(supabase: any, scope: string, month?: string) {
    let query = supabase.from('transactions').select('*');

    if (scope === 'month' && month) {
        const [year, m] = month.split('-').map(Number);
        const startDate = `${year}-${String(m).padStart(2, '0')}-01`;
        const endDate = new Date(year, m, 0).toISOString().split('T')[0];
        query = query.gte('date', startDate).lte('date', endDate);
    } else if (scope === 'year') {
        const currentYear = new Date().getFullYear();
        query = query.gte('date', `${currentYear}-01-01`).lte('date', `${currentYear}-12-31`);
    }

    const { data: transactions, error } = await query.order('date', { ascending: true }).limit(500);

    if (error) throw new Error(`Erro ao buscar transações: ${error.message}`);

    const txs = transactions || [];
    const aggregated = aggregateFinancialData(txs);
    const warnings: string[] = [];

    if (txs.length >= 500) {
        warnings.push('Análise limitada às 500 transações mais recentes');
    }

    // Get last transaction date for cache invalidation
    const lastTxDate = txs.length > 0 ? txs[txs.length - 1].date : null;

    return { transactions: txs, aggregated, scope, month, warnings, lastTxDate };
}

function aggregateFinancialData(transactions: any[]) {
    const activeTxs = transactions.filter(t => !t.is_internal_transfer);

    const revenue = activeTxs
        .filter(t => t.type === 'CREDIT')
        .reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);

    const expenses = activeTxs
        .filter(t => t.type === 'DEBIT')
        .reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);

    const balance = revenue - expenses;

    // By category
    const byCategory: Record<string, { revenue: number; expenses: number; count: number }> = {};
    activeTxs.forEach(t => {
        const cat = t.category || 'Outros';
        if (!byCategory[cat]) byCategory[cat] = { revenue: 0, expenses: 0, count: 0 };
        if (t.type === 'CREDIT') byCategory[cat].revenue += Math.abs(Number(t.amount));
        else byCategory[cat].expenses += Math.abs(Number(t.amount));
        byCategory[cat].count++;
    });

    // By bank (via account name join)
    const byBank: Record<string, { revenue: number; expenses: number; count: number }> = {};
    activeTxs.forEach(t => {
        const bank = t.accounts?.name || t.account_name || 'Desconhecido';
        if (!byBank[bank]) byBank[bank] = { revenue: 0, expenses: 0, count: 0 };
        if (t.type === 'CREDIT') byBank[bank].revenue += Math.abs(Number(t.amount));
        else byBank[bank].expenses += Math.abs(Number(t.amount));
        byBank[bank].count++;
    });

    // Anomaly detection (2 standard deviations)
    const amounts = activeTxs.map(t => Math.abs(Number(t.amount)));
    const mean = amounts.length > 0 ? amounts.reduce((s, a) => s + a, 0) / amounts.length : 0;
    const stdDev = amounts.length > 0
        ? Math.sqrt(amounts.reduce((s, a) => s + Math.pow(a - mean, 2), 0) / amounts.length)
        : 0;

    const anomalies = activeTxs
        .filter(t => Math.abs(Number(t.amount)) > mean + 2 * stdDev)
        .map(t => ({
            date: t.date,
            description: t.description,
            amount: Number(t.amount),
            type: t.type,
            deviationFactor: Math.abs(Number(t.amount)) / (mean || 1)
        }))
        .slice(0, 10);

    return {
        totalRevenue: revenue,
        totalExpenses: expenses,
        balance,
        transactionCount: activeTxs.length,
        averageTransaction: mean,
        stdDeviation: stdDev,
        byCategory,
        byBank,
        anomalies
    };
}

// ========================
// Conversation History
// ========================

async function loadConversationHistory(supabase: any, conversationId?: string) {
    if (!conversationId) return [];

    const { data, error } = await supabase
        .from('ai_conversations')
        .select('user_message, ai_response')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(10);

    if (error) {
        console.error('Error loading conversation history:', error);
        return [];
    }

    return data || [];
}

async function saveConversationEntry(supabase: any, entry: {
    conversationId: string;
    userMessage: string;
    aiResponse: string;
    scope: string;
    month?: string;
    tokensUsed: number;
}) {
    const { data, error } = await supabase
        .from('ai_conversations')
        .insert({
            conversation_id: entry.conversationId,
            user_message: entry.userMessage,
            ai_response: entry.aiResponse,
            scope: entry.scope,
            month: entry.month,
            tokens_used: entry.tokensUsed,
            created_at: new Date().toISOString()
        })
        .select('id')
        .single();

    if (error) console.error('Error saving conversation:', error);
    return data?.id || entry.conversationId;
}

// ========================
// Cache System (1-day TTL)
// ========================

function generateCacheKey(message: string, data: any, hasContext: boolean): string {
    if (hasContext) return ''; // Never cache contextual conversations

    const normalized = message.toLowerCase().trim().substring(0, 80);
    const dataFingerprint = `${data.aggregated.transactionCount}_${data.aggregated.totalRevenue.toFixed(0)}_${data.aggregated.totalExpenses.toFixed(0)}_${data.lastTxDate || ''}`;

    return `ai_${createHash('md5').update(normalized + dataFingerprint).digest('hex')}`;
}

async function checkCache(supabase: any, key: string): Promise<{ content: string } | null> {
    if (!key) return null;

    const { data } = await supabase
        .from('ai_cache')
        .select('content, created_at')
        .eq('cache_key', key)
        .single();

    if (!data) return null;

    // 1-day TTL
    const cacheAge = Date.now() - new Date(data.created_at).getTime();
    if (cacheAge > 24 * 60 * 60 * 1000) return null;

    // Update access stats
    await supabase
        .from('ai_cache')
        .update({
            accessed_count: (data.accessed_count || 0) + 1,
            last_accessed_at: new Date().toISOString()
        })
        .eq('cache_key', key);

    return { content: data.content };
}

async function saveToCache(supabase: any, key: string, analysis: { text: string; tokensUsed: number }) {
    if (!key) return;

    await supabase
        .from('ai_cache')
        .upsert({
            cache_key: key,
            content: analysis.text,
            tokens_used: analysis.tokensUsed,
            created_at: new Date().toISOString(),
            accessed_count: 0
        });
}

// ========================
// Gemini Integration (Multi-Model Fallback + Retry)
// ========================

const GEMINI_MODELS = [
    'gemini-1.5-flash',      // Primary — best quota/quality ratio
    'gemini-1.5-flash-8b',   // Fallback — smaller, more quota headroom
];

const SAFETY_SETTINGS = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

async function callGeminiWithFallback(prompt: string) {
    let lastError: any;

    for (const modelName of GEMINI_MODELS) {
        try {
            console.log(`🤖 Trying model: ${modelName}`);
            const result = await callGeminiWithRetry(prompt, modelName);
            console.log(`✅ Success with ${modelName}`);
            return { ...result, modelUsed: modelName };
        } catch (error: any) {
            console.warn(`❌ ${modelName} failed:`, error.message?.substring(0, 100));
            lastError = error;

            // Only fallback on quota errors (429)
            const isQuota = error.status === 429
                || error.message?.includes('429')
                || error.message?.includes('quota')
                || error.message?.includes('RESOURCE_EXHAUSTED');

            if (!isQuota) throw error; // Non-quota errors → fail immediately
        }
    }

    throw lastError || new Error('Todos os modelos excederam quota');
}

async function callGeminiWithRetry(prompt: string, modelName: string, maxRetries = 2) {
    const model = genAI.getGenerativeModel({
        model: modelName,
        safetySettings: SAFETY_SETTINGS,
        generationConfig: { temperature: 0.7, maxOutputTokens: 4096 }
    });

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            const result = await model.generateContent(prompt);
            const response = result.response;

            if (response.promptFeedback?.blockReason) {
                throw new Error(`Bloqueado: ${response.promptFeedback.blockReason}`);
            }

            return {
                text: response.text(),
                tokensUsed: response.usageMetadata?.totalTokenCount || 0
            };
        } catch (error: any) {
            const isQuota = error.status === 429
                || error.message?.includes('429')
                || error.message?.includes('RESOURCE_EXHAUSTED');

            if (!isQuota || attempt === maxRetries) throw error;

            // Exponential backoff: 2s, 4s
            const delay = Math.min(2000 * Math.pow(2, attempt), 8000);
            console.log(`⏳ Retry ${attempt + 1}/${maxRetries} in ${delay}ms...`);
            await new Promise(r => setTimeout(r, delay));
        }
    }

    throw new Error('Max retries exceeded');
}

// ========================
// System Prompt Builder
// ========================

function buildSystemPrompt(data: any, scope: string): string {
    const { aggregated, warnings } = data;
    const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const warningBlock = warnings?.length > 0
        ? `\n⚠️ Avisos: ${warnings.join(', ')}\n`
        : '';

    const categoryBlock = Object.entries(aggregated.byCategory)
        .map(([cat, d]: [string, any]) =>
            `- **${cat}:** Receitas R$ ${fmt(d.revenue)} | Despesas R$ ${fmt(d.expenses)} | ${d.count} transações`)
        .join('\n');

    const bankBlock = Object.entries(aggregated.byBank)
        .map(([bank, d]: [string, any]) =>
            `- **${bank}:** Receitas R$ ${fmt(d.revenue)} | Despesas R$ ${fmt(d.expenses)} | ${d.count} transações`)
        .join('\n');

    const anomalyBlock = aggregated.anomalies.length > 0
        ? aggregated.anomalies.map((a: any) =>
            `⚠️ **${a.date}** — ${a.description}: R$ ${fmt(Math.abs(a.amount))} (${a.deviationFactor.toFixed(1)}x acima da média)`
        ).join('\n')
        : 'Nenhuma anomalia significativa detectada.';

    return `Você é o Alpha Advisor, assistente financeiro pessoal inteligente.

## CONTEXTO DOS DADOS

**Escopo:** ${scope === 'month' ? `Mês ${data.month}` : scope === 'year' ? 'Ano completo' : 'Histórico completo'}
${warningBlock}

### Resumo Financeiro
- **Receitas:** R$ ${fmt(aggregated.totalRevenue)}
- **Despesas:** R$ ${fmt(aggregated.totalExpenses)}
- **Saldo:** R$ ${fmt(aggregated.balance)} ${aggregated.balance >= 0 ? '✅' : '⚠️'}
- **Transações:** ${aggregated.transactionCount}
- **Média por transação:** R$ ${fmt(aggregated.averageTransaction)}
- **Desvio padrão:** R$ ${fmt(aggregated.stdDeviation)}

### Por Categoria
${categoryBlock || 'Sem dados de categoria.'}

### Por Banco
${bankBlock || 'Sem dados de banco.'}

### Anomalias Detectadas (2σ)
${anomalyBlock}

## INSTRUÇÕES

1. **Identificar Padrões:** Transações incomuns, gastos recorrentes suspeitos, mudanças bruscas
2. **Saúde Financeira:** Receitas vs despesas, distribuição, categorias problemáticas
3. **Estratégias Acionáveis:** Específicas (ex: "Reduza X em 20%"), priorizadas por impacto
4. **Educação:** Conceitos relevantes, dicas práticas, seja encorajador mas honesto

## FORMATO
- Markdown com **negrito** para destaques
- Emojis para categorização (📈 📉 ⚠️ ✅ 💡 🎯)
- Valores formatados (R$ X.XXX,XX)
- Seja conversacional, amigável e direto
- Não invente dados — use apenas o que foi fornecido
- Lembre-se do contexto da conversa anterior ao responder`;
}
