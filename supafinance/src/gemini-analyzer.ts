import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no .env');
}

const genAI = new GoogleGenerativeAI(apiKey);

// ============================================
// INTERFACES
// ============================================

export interface MonthlyAnalysis {
    resumo: string;
    entradas_vs_saidas: {
        entradas: number;
        saidas: number;
        saldo: number;
    };
    categorias_top: Array<{
        categoria: string;
        total: number;
        percentual: number;
        transacoes: number;
    }>;
    desperdicios: string[];
    insights: string[];
    nota: number;
    comparacao_mes_anterior?: string;
}

export interface YearlyAnalysis {
    resumo_ano: string;
    total_ano: {
        entradas: number;
        saidas: number;
        saldo: number;
    };
    melhor_mes?: {
        mes: string;
        economia: number;
    };
    pior_mes?: {
        mes: string;
        excesso: number;
    };
    tendencia: string;
    categorias_ano: Array<{
        categoria: string;
        total: number;
    }>;
    nota_geral: number;
    previsao_proximo_ano?: string;
}

export interface AutoInsights {
    padroes: string[];
    desperdicios_ocultos: Array<{
        tipo: string;
        valor_mensal: number;
        sugestao: string;
    }>;
    oportunidades: string[];
    alertas_metas?: Array<{
        categoria: string;
        status: string;
        acao?: string;
    }>;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Auto-categorize transaction based on description
 */
export function estimateCategory(description: string): string {
    const desc = description.toLowerCase();

    if (desc.includes('uber') || desc.includes('99') || desc.includes('taxi')) {
        return 'transporte';
    }
    if (desc.includes('ifood') || desc.includes('rappi') || desc.includes('delivery')) {
        return 'delivery';
    }
    if (desc.includes('netflix') || desc.includes('spotify') || desc.includes('prime')) {
        return 'assinaturas';
    }
    if (desc.includes('posto') || desc.includes('gasolina') || desc.includes('combustível')) {
        return 'combustível';
    }
    if (desc.includes('mercado') || desc.includes('supermercado')) {
        return 'mercado';
    }
    if (desc.includes('farmacia') || desc.includes('droga')) {
        return 'saúde';
    }
    if (desc.includes('energia') || desc.includes('agua') || desc.includes('aguas') || desc.includes('energisa') || desc.includes('cagepa')) {
        return 'contas';
    }
    if (desc.includes('internet') || desc.includes('telefone') || desc.includes('vivo') || desc.includes('claro')) {
        return 'telecomunicações';
    }

    return 'outros';
}

/**
 * Clean Gemini response to extract valid JSON (IMPROVED)
 */
function cleanGeminiJSON(text: string): string {
    console.log('🔍 [DEBUG] Resposta bruta do Gemini:', text.substring(0, 500));

    // Remove markdown code blocks
    let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');

    // Remove espaços em branco no início/fim
    cleaned = cleaned.trim();

    // Encontrar o primeiro '{' e o último '}'
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');

    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        cleaned = cleaned.substring(firstBrace, lastBrace + 1);
        console.log('✅ [DEBUG] JSON extraído com sucesso');
        return cleaned;
    }

    console.warn('⚠️ [DEBUG] Não foi possível extrair JSON válido');
    return cleaned;
}

/**
 * Create authenticated Supabase client for user
 */
function createAuthClient(token: string) {
    return createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_ANON_KEY!,
        {
            global: {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        }
    );
}

/**
 * NOVA FUNÇÃO: Call Gemini with robust error handling
 */
async function callGeminiWithRetry(
    prompt: string,
    maxRetries: number = 2
): Promise<any> {
    const model = genAI.getGenerativeModel({
        model: 'gemini-flash-latest',
        safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
        generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048,
        },
    });

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            console.log(`🤖 [Gemini] Tentativa ${attempt}/${maxRetries}`);

            const result = await model.generateContent(prompt);
            const response = result.response;

            // CRÍTICO: Verificar se foi bloqueado por segurança
            if (response.promptFeedback?.blockReason) {
                throw new Error(`Bloqueado por segurança: ${response.promptFeedback.blockReason}`);
            }

            // Verificar finish reason
            const candidate = response.candidates?.[0];
            if (!candidate) {
                throw new Error('Nenhuma resposta gerada');
            }

            console.log(`📊 [Gemini] Finish Reason: ${candidate.finishReason}`);

            if (candidate.finishReason === 'SAFETY') {
                console.error('⛔ [Gemini] Resposta bloqueada por filtro de segurança');
                console.error('Safety Ratings:', candidate.safetyRatings);
                throw new Error('Conteúdo bloqueado por filtro de segurança');
            }

            if (candidate.finishReason !== 'STOP' && candidate.finishReason !== 'MAX_TOKENS') {
                throw new Error(`Finish reason inesperado: ${candidate.finishReason}`);
            }

            const responseText = response.text();
            console.log('✅ [Gemini] Resposta recebida com sucesso');

            // Parse JSON
            const cleanedJSON = cleanGeminiJSON(responseText);
            const parsed = JSON.parse(cleanedJSON);

            return parsed;

        } catch (error: any) {
            console.error(`❌ [Gemini] Erro na tentativa ${attempt}:`, error.message);

            // Se for erro de parsing e não for a última tentativa, tenta novamente
            if (attempt < maxRetries && error instanceof SyntaxError) {
                console.log('🔄 Tentando novamente com prompt simplificado...');
                await new Promise(resolve => setTimeout(resolve, 1000)); // Esperar 1s
                continue;
            }

            // Se for a última tentativa ou erro crítico, propagar
            if (attempt === maxRetries) {
                throw error;
            }
        }
    }

    throw new Error('Falha após todas as tentativas');
}

// ============================================
// MONTHLY ANALYSIS (CORRIGIDA)
// ============================================

export async function analyzeMonthly(
    userId: string,
    year: number,
    month: number,
    token: string
): Promise<MonthlyAnalysis> {
    console.log(`📅 [Análise Mensal] Iniciando para ${month}/${year}`);

    const userSupabase = createAuthClient(token);

    // Date range for the month
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    console.log(`📆 Período: ${startDate} a ${endDate}`);

    // Fetch transactions
    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false })
        .limit(100);

    if (error) {
        console.error('❌ Erro ao buscar transações:', error);
        throw new Error(`Erro ao buscar transações: ${error.message}`);
    }

    console.log(`💳 ${transactions?.length || 0} transações encontradas`);

    if (!transactions || transactions.length === 0) {
        return {
            resumo: 'Nenhuma transação encontrada neste período.',
            entradas_vs_saidas: { entradas: 0, saidas: 0, saldo: 0 },
            categorias_top: [],
            desperdicios: [],
            insights: ['Importe transações para começar a análise'],
            nota: 0
        };
    }

    // Calculate totals
    const totalCredits = transactions
        .filter((t: any) => t.type === 'CREDIT')
        .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);

    const totalDebits = transactions
        .filter((t: any) => t.type === 'DEBIT')
        .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);

    console.log(`💰 Entradas: R$ ${totalCredits.toFixed(2)} | Saídas: R$ ${totalDebits.toFixed(2)}`);

    // Categorize and aggregate
    const categoryMap: Record<string, { total: number; count: number }> = {};

    transactions.forEach((t: any) => {
        if (t.type === 'DEBIT') {
            const category = t.category || estimateCategory(t.description);
            if (!categoryMap[category]) {
                categoryMap[category] = { total: 0, count: 0 };
            }
            categoryMap[category].total += parseFloat(t.amount);
            categoryMap[category].count += 1;
        }
    });

    // Prepare summary for Gemini (SIMPLIFIED)
    const transactionsSummary = transactions.slice(0, 30).map((t: any) => ({
        data: t.date,
        tipo: t.type === 'CREDIT' ? 'entrada' : 'saida',
        valor: parseFloat(t.amount).toFixed(2),
        categoria: t.category || estimateCategory(t.description),
        desc: t.description.substring(0, 50)
    }));

    // Gemini prompt (MELHORADO)
    const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

    const prompt = `Analise estes dados financeiros de ${monthNames[month - 1]}/${year}:

TOTAIS:
- Entradas: R$ ${totalCredits.toFixed(2)}
- Saídas: R$ ${totalDebits.toFixed(2)}
- Saldo: R$ ${(totalCredits - totalDebits).toFixed(2)}

AMOSTRA DE TRANSAÇÕES (primeiras 30):
${JSON.stringify(transactionsSummary, null, 2)}

Retorne SOMENTE um objeto JSON válido (sem texto adicional) no seguinte formato:
{
  "resumo": "breve resumo do mês em 2-3 frases",
  "desperdicios": ["item 1 com valor", "item 2 com valor"],
  "insights": ["observação 1", "observação 2"],
  "nota": numero_de_0_a_10
}

IMPORTANTE:
- Seja objetivo e direto
- A nota deve refletir saúde financeira (0=crítico, 10=excelente)
- Identifique gastos pequenos que se repetem
- Retorne APENAS o JSON, sem explicações antes ou depois`;

    try {
        const geminiAnalysis = await callGeminiWithRetry(prompt);

        // Validação
        if (!geminiAnalysis.resumo || !Array.isArray(geminiAnalysis.insights)) {
            throw new Error('Resposta do Gemini em formato inválido');
        }

        // Build categorias_top
        const categorias_top = Object.entries(categoryMap)
            .map(([categoria, data]) => ({
                categoria,
                total: data.total,
                percentual: Math.round((data.total / totalDebits) * 100),
                transacoes: data.count
            }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 5);

        console.log('✅ [Análise Mensal] Concluída com sucesso');

        return {
            resumo: geminiAnalysis.resumo,
            entradas_vs_saidas: {
                entradas: totalCredits,
                saidas: totalDebits,
                saldo: totalCredits - totalDebits
            },
            categorias_top,
            desperdicios: geminiAnalysis.desperdicios || [],
            insights: geminiAnalysis.insights || [],
            nota: geminiAnalysis.nota || 5
        };

    } catch (error: any) {
        console.error('❌ [Análise Mensal] Erro ao chamar Gemini:', error.message);
        console.error('Stack:', error.stack);

        // Fallback: return basic analysis without AI
        const categorias_top = Object.entries(categoryMap)
            .map(([categoria, data]) => ({
                categoria,
                total: data.total,
                percentual: Math.round((data.total / totalDebits) * 100),
                transacoes: data.count
            }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 5);

        return {
            resumo: `Em ${monthNames[month - 1]}/${year}, você teve R$ ${totalCredits.toFixed(2)} de entradas e R$ ${totalDebits.toFixed(2)} de saídas. Saldo: R$ ${(totalCredits - totalDebits).toFixed(2)}.`,
            entradas_vs_saidas: {
                entradas: totalCredits,
                saidas: totalDebits,
                saldo: totalCredits - totalDebits
            },
            categorias_top,
            desperdicios: [`⚠️ Análise da IA indisponível: ${error.message}`],
            insights: ['Tente novamente ou verifique os logs do servidor'],
            nota: 5
        };
    }
}

// ============================================
// YEARLY ANALYSIS (CORRIGIDA)
// ============================================

export async function analyzeYearly(
    userId: string,
    year: number,
    token: string
): Promise<YearlyAnalysis> {
    console.log(`📅 [Análise Anual] Iniciando para ${year}`);

    const userSupabase = createAuthClient(token);

    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;

    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false })
        .limit(1000);

    if (error) {
        throw new Error(`Erro ao buscar transações: ${error.message}`);
    }

    console.log(`💳 ${transactions?.length || 0} transações encontradas`);

    if (!transactions || transactions.length === 0) {
        return {
            resumo_ano: `Nenhuma transação encontrada em ${year}.`,
            total_ano: { entradas: 0, saidas: 0, saldo: 0 },
            tendencia: 'Sem dados suficientes',
            categorias_ano: [],
            nota_geral: 0
        };
    }

    // Calculate yearly totals
    const totalCredits = transactions
        .filter((t: any) => t.type === 'CREDIT')
        .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);

    const totalDebits = transactions
        .filter((t: any) => t.type === 'DEBIT')
        .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);

    // Aggregate by category
    const categoryMap: Record<string, number> = {};
    transactions.forEach((t: any) => {
        if (t.type === 'DEBIT') {
            const category = t.category || estimateCategory(t.description);
            categoryMap[category] = (categoryMap[category] || 0) + parseFloat(t.amount);
        }
    });

    const categorias_ano = Object.entries(categoryMap)
        .map(([categoria, total]) => ({ categoria, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 10);

    // Monthly breakdown
    const monthlyData: Record<number, { credits: number; debits: number }> = {};
    transactions.forEach((t: any) => {
        const month = new Date(t.date).getMonth() + 1;
        if (!monthlyData[month]) {
            monthlyData[month] = { credits: 0, debits: 0 };
        }
        if (t.type === 'CREDIT') {
            monthlyData[month].credits += parseFloat(t.amount);
        } else {
            monthlyData[month].debits += parseFloat(t.amount);
        }
    });

    const prompt = `Analise estes dados financeiros do ano ${year}:

TOTAIS DO ANO:
- Entradas: R$ ${totalCredits.toFixed(2)}
- Saídas: R$ ${totalDebits.toFixed(2)}
- Saldo: R$ ${(totalCredits - totalDebits).toFixed(2)}

DADOS MENSAIS:
${JSON.stringify(monthlyData, null, 2)}

TOP 5 CATEGORIAS:
${JSON.stringify(categorias_ano.slice(0, 5), null, 2)}

Retorne SOMENTE um objeto JSON válido:
{
  "resumo_ano": "resumo em 2-3 frases",
  "tendencia": "descrição da tendência",
  "nota_geral": numero_de_0_a_10,
  "previsao_proximo_ano": "previsão opcional"
}`;

    try {
        const geminiAnalysis = await callGeminiWithRetry(prompt);

        console.log('✅ [Análise Anual] Concluída com sucesso');

        return {
            resumo_ano: geminiAnalysis.resumo_ano,
            total_ano: {
                entradas: totalCredits,
                saidas: totalDebits,
                saldo: totalCredits - totalDebits
            },
            tendencia: geminiAnalysis.tendencia,
            categorias_ano,
            nota_geral: geminiAnalysis.nota_geral || 5,
            previsao_proximo_ano: geminiAnalysis.previsao_proximo_ano
        };

    } catch (error: any) {
        console.error('❌ [Análise Anual] Erro:', error.message);

        return {
            resumo_ano: `Em ${year}, você teve R$ ${totalCredits.toFixed(2)} de entradas e R$ ${totalDebits.toFixed(2)} de saídas.`,
            total_ano: {
                entradas: totalCredits,
                saidas: totalDebits,
                saldo: totalCredits - totalDebits
            },
            tendencia: `⚠️ Análise da IA indisponível: ${error.message}`,
            categorias_ano,
            nota_geral: 5
        };
    }
}

// ============================================
// AUTO INSIGHTS (CORRIGIDA)
// ============================================

export async function generateAutoInsights(
    userId: string,
    token: string
): Promise<AutoInsights> {
    console.log(`🔍 [Auto Insights] Iniciando`);

    const userSupabase = createAuthClient(token);

    // Last 90 days
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false })
        .limit(200);

    if (error) {
        throw new Error(`Erro ao buscar transações: ${error.message}`);
    }

    console.log(`💳 ${transactions?.length || 0} transações encontradas`);

    if (!transactions || transactions.length === 0) {
        return {
            padroes: [],
            desperdicios_ocultos: [],
            oportunidades: ['Importe mais transações para obter insights']
        };
    }

    // Prepare summary
    const summary = transactions.slice(0, 50).map((t: any) => ({
        data: t.date,
        tipo: t.type === 'CREDIT' ? 'entrada' : 'saida',
        valor: parseFloat(t.amount).toFixed(2),
        categoria: t.category || estimateCategory(t.description),
        desc: t.description.substring(0, 40)
    }));

    const prompt = `Analise estes dados dos últimos 90 dias:

${JSON.stringify(summary, null, 2)}

Identifique:
1. Padrões de gastos repetitivos
2. Desperdícios ocultos (taxas, pequenos gastos frequentes)
3. Oportunidades de economia

Retorne SOMENTE um JSON:
{
  "padroes": ["padrão 1", "padrão 2"],
  "desperdicios_ocultos": [{"tipo": "nome", "valor_mensal": numero, "sugestao": "texto"}],
  "oportunidades": ["oportunidade 1 com valor estimado"]
}`;

    try {
        const geminiInsights = await callGeminiWithRetry(prompt);

        console.log('✅ [Auto Insights] Concluídos com sucesso');

        return {
            padroes: geminiInsights.padroes || [],
            desperdicios_ocultos: geminiInsights.desperdicios_ocultos || [],
            oportunidades: geminiInsights.oportunidades || []
        };

    } catch (error: any) {
        console.error('❌ [Auto Insights] Erro:', error.message);

        return {
            padroes: [`⚠️ Análise indisponível: ${error.message}`],
            desperdicios_ocultos: [],
            oportunidades: ['Tente novamente mais tarde']
        };
    }
}