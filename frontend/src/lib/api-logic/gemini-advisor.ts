import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { createAuthClient } from './supabase-admin';

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no .env');
}

const genAI = new GoogleGenerativeAI(apiKey);

export interface FinancialAnalysis {
    gastos_por_categoria: Record<string, number>;
    desperdícios: string[];
    insights: string[];
    nota_geral: number;
}

function cleanGeminiJSON(text: string): string {
    let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    cleaned = cleaned.trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        return cleaned.substring(firstBrace, lastBrace + 1);
    }
    return cleaned;
}

async function callGeminiWithRetry(prompt: string, maxRetries: number = 2): Promise<any> {
    const model = genAI.getGenerativeModel({
        model: 'gemini-flash-latest',
        safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
    });

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const result = await model.generateContent(prompt);
            const response = result.response;
            if (response.promptFeedback?.blockReason) throw new Error(`Bloqueado por segurança: ${response.promptFeedback.blockReason}`);
            const candidate = response.candidates?.[0];
            if (!candidate) throw new Error('Nenhuma resposta gerada');
            if (candidate.finishReason === 'SAFETY') throw new Error('Conteúdo bloqueado por filtro de segurança');
            const responseText = response.text();
            const cleanedJSON = cleanGeminiJSON(responseText);
            return JSON.parse(cleanedJSON);
        } catch (error: any) {
            if (attempt < maxRetries && (error instanceof SyntaxError || error.message.includes('fetch'))) {
                await new Promise(resolve => setTimeout(resolve, 1000));
                continue;
            }
            if (attempt === maxRetries) throw error;
        }
    }
}

export async function analyzeFinances(userId: string, startDate: string, endDate: string, token: string): Promise<FinancialAnalysis> {
    const userSupabase = createAuthClient(token);
    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false })
        .limit(100);

    if (error) throw new Error(`Erro ao buscar transações: ${error.message}`);
    if (!transactions || transactions.length === 0) {
        return { gastos_por_categoria: {}, desperdícios: [], insights: ['Sem transações no período'], nota_geral: 0 };
    }

    const summary = transactions.slice(0, 30).map((t: any) => ({
        data: t.date,
        tipo: t.type === 'CREDIT' ? 'entrada' : 'saida',
        valor: parseFloat(t.amount).toFixed(2),
        categoria: t.category || 'Não definida',
        desc: t.description.substring(0, 50)
    }));

    const totalCredits = transactions.filter((t: any) => t.type === 'CREDIT').reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);
    const totalDebits = transactions.filter((t: any) => t.type === 'DEBIT').reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);

    const prompt = `Você é um consultor financeiro direto e honesto. Analise:
Entradas: R$ ${totalCredits.toFixed(2)} | Saídas: R$ ${totalDebits.toFixed(2)} | Saldo: R$ ${(totalCredits - totalDebits).toFixed(2)}
Transações: ${JSON.stringify(summary, null, 2)}
Retorne APENAS JSON: { "gastos_por_categoria": {}, "desperdícios": [], "insights": [], "nota_geral": 0 }`;

    try {
        const geminiAnalysis = await callGeminiWithRetry(prompt);
        return {
            gastos_por_categoria: geminiAnalysis.gastos_por_categoria || {},
            desperdícios: geminiAnalysis.desperdícios || [],
            insights: geminiAnalysis.insights || [],
            nota_geral: geminiAnalysis.nota_geral || 5,
        };
    } catch (error: any) {
        return { gastos_por_categoria: {}, desperdícios: [`Erro: ${error.message}`], insights: ['Falha na análise'], nota_geral: 5 };
    }
}

export async function generateFinancialAdvice(userId: string, year: number, month: number, token: string): Promise<string> {
    const userSupabase = createAuthClient(token);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate);

    if (error) throw new Error(`Erro ao buscar dados: ${error.message}`);
    if (!transactions || transactions.length === 0) return "Não encontrei transações para este mês.";

    const entriesTotal = transactions.filter(t => t.type === 'CREDIT').reduce((s, t) => s + parseFloat(t.amount || 0), 0);
    const exitsTotal = transactions.filter(t => t.type === 'DEBIT').reduce((s, t) => s + parseFloat(t.amount || 0), 0);
    const topSpending = transactions.filter(t => t.type === 'DEBIT').sort((a, b) => parseFloat(b.amount) - parseFloat(a.amount)).slice(0, 5).map(t => `- **${t.description}**: R$ ${parseFloat(t.amount).toFixed(2)}`);

    const prompt = `Você é o Alpha Advisor. Analise o mês ${month}/${year}:
Entradas: R$ ${entriesTotal.toFixed(2)} | Saídas: R$ ${exitsTotal.toFixed(2)} | Saldo: R$ ${(entriesTotal - exitsTotal).toFixed(2)}
Top gastos:
${topSpending.join('\n')}
Dê em Markdown: 1. Resumo Executivo, 2. Alertas de Desperdício, 3. Plano de Ação.`;

    const model = genAI.getGenerativeModel({ model: 'gemini-flash-latest' });
    try {
        const result = await model.generateContent(prompt);
        return result.response.text();
    } catch (err: any) {
        throw new Error('Erro no Gemini. Tente novamente.');
    }
}
