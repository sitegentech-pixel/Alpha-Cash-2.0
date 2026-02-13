import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { createAuthClient } from './supabase-admin';

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no .env');
}

const genAI = new GoogleGenerativeAI(apiKey);

export interface MonthlyAnalysis {
    resumo: string;
    entradas_vs_saidas: { entradas: number; saidas: number; saldo: number; };
    categorias_top: Array<{ categoria: string; total: number; percentual: number; transacoes: number; }>;
    desperdicios: string[];
    insights: string[];
    nota: number;
}

export interface YearlyAnalysis {
    resumo_ano: string;
    total_ano: { entradas: number; saidas: number; saldo: number; };
    tendencia: string;
    categorias_ano: Array<{ categoria: string; total: number; }>;
    nota_geral: number;
    previsao_proximo_ano?: string;
}

export interface AutoInsights {
    padroes: string[];
    desperdicios_ocultos: Array<{ tipo: string; valor_mensal: number; sugestao: string; }>;
    oportunidades: string[];
}

export function estimateCategory(description: string): string {
    const desc = description.toLowerCase();
    if (desc.includes('uber') || desc.includes('99') || desc.includes('taxi')) return 'transporte';
    if (desc.includes('ifood') || desc.includes('rappi') || desc.includes('delivery')) return 'delivery';
    if (desc.includes('netflix') || desc.includes('spotify') || desc.includes('prime')) return 'assinaturas';
    if (desc.includes('posto') || desc.includes('gasolina')) return 'combustível';
    if (desc.includes('mercado')) return 'mercado';
    if (desc.includes('farmacia')) return 'saúde';
    if (desc.includes('energia') || desc.includes('agua') || desc.includes('energisa')) return 'contas';
    if (desc.includes('internet') || desc.includes('vivo') || desc.includes('claro')) return 'telecomunicações';
    return 'outros';
}

function cleanGeminiJSON(text: string): string {
    let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) return cleaned.substring(firstBrace, lastBrace + 1);
    return cleaned;
}

async function callGeminiWithRetry(prompt: string, maxRetries: number = 2): Promise<any> {
    const model = genAI.getGenerativeModel({
        model: 'gemini-flash-latest',
        safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
    });

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const result = await model.generateContent(prompt);
            const response = result.response;
            if (response.promptFeedback?.blockReason) throw new Error(`Bloqueado: ${response.promptFeedback.blockReason}`);
            const candidate = response.candidates?.[0];
            if (!candidate || candidate.finishReason === 'SAFETY') throw new Error('Falha na geração');
            const responseText = response.text();
            const cleanedJSON = cleanGeminiJSON(responseText);
            return JSON.parse(cleanedJSON);
        } catch (error: any) {
            if (attempt < maxRetries && error instanceof SyntaxError) {
                await new Promise(resolve => setTimeout(resolve, 1000));
                continue;
            }
            if (attempt === maxRetries) throw error;
        }
    }
}

export async function analyzeMonthly(userId: string, year: number, month: number, token: string): Promise<MonthlyAnalysis> {
    const userSupabase = createAuthClient(token);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    const { data: transactions, error } = await userSupabase
        .from('transactions').select('*').eq('user_id', userId).gte('date', startDate).lte('date', endDate).order('date', { ascending: false }).limit(100);

    if (error) throw new Error(`Erro: ${error.message}`);
    if (!transactions || transactions.length === 0) return { resumo: 'Sem dados', entradas_vs_saidas: { entradas: 0, saidas: 0, saldo: 0 }, categorias_top: [], desperdicios: [], insights: [], nota: 0 };

    const totalCredits = transactions.filter(t => t.type === 'CREDIT').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const totalDebits = transactions.filter(t => t.type === 'DEBIT').reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const categoryMap: Record<string, { total: number; count: number }> = {};
    transactions.forEach(t => {
        if (t.type === 'DEBIT') {
            const cat = t.category || estimateCategory(t.description);
            if (!categoryMap[cat]) categoryMap[cat] = { total: 0, count: 0 };
            categoryMap[cat].total += parseFloat(t.amount);
            categoryMap[cat].count += 1;
        }
    });

    const prompt = `Analise o mês ${month}/${year}: Entradas R$ ${totalCredits.toFixed(2)}, Saídas R$ ${totalDebits.toFixed(2)}. JSON format: { "resumo": "", "desperdicios": [], "insights": [], "nota": 0 }`;
    try {
        const geminiAnalysis = await callGeminiWithRetry(prompt);
        const cats = Object.entries(categoryMap).map(([categoria, data]) => ({ categoria, total: data.total, percentual: Math.round((data.total / totalDebits) * 100), transacoes: data.count })).sort((a, b) => b.total - a.total).slice(0, 5);
        return { resumo: geminiAnalysis.resumo, entradas_vs_saidas: { entradas: totalCredits, saidas: totalDebits, saldo: totalCredits - totalDebits }, categorias_top: cats, desperdicios: geminiAnalysis.desperdicios || [], insights: geminiAnalysis.insights || [], nota: geminiAnalysis.nota || 5 };
    } catch {
        return { resumo: 'Fallback', entradas_vs_saidas: { entradas: totalCredits, saidas: totalDebits, saldo: totalCredits - totalDebits }, categorias_top: [], desperdicios: [], insights: [], nota: 5 };
    }
}

export async function analyzeYearly(userId: string, year: number, token: string): Promise<YearlyAnalysis> {
    const userSupabase = createAuthClient(token);
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    const { data: transactions, error } = await userSupabase.from('transactions').select('*').eq('user_id', userId).gte('date', startDate).lte('date', endDate).limit(1000);
    if (error) throw error;
    if (!transactions || transactions.length === 0) return { resumo_ano: 'Sem dados', total_ano: { entradas: 0, saidas: 0, saldo: 0 }, tendencia: 'N/A', categorias_ano: [], nota_geral: 0 };
    const totalCredits = transactions.filter(t => t.type === 'CREDIT').reduce((s, t) => s + parseFloat(t.amount), 0);
    const totalDebits = transactions.filter(t => t.type === 'DEBIT').reduce((s, t) => s + parseFloat(t.amount), 0);
    const prompt = `Analise o ano ${year}. Entradas R$ ${totalCredits}, Saídas R$ ${totalDebits}. JSON: { "resumo_ano": "", "tendencia": "", "nota_geral": 0 }`;
    const res = await callGeminiWithRetry(prompt);
    return { resumo_ano: res.resumo_ano, total_ano: { entradas: totalCredits, saidas: totalDebits, saldo: totalCredits - totalDebits }, tendencia: res.tendencia, categorias_ano: [], nota_geral: res.nota_geral };
}

export async function generateAutoInsights(userId: string, token: string): Promise<AutoInsights> {
    const userSupabase = createAuthClient(token);
    const { data: transactions, error } = await userSupabase.from('transactions').select('*').eq('user_id', userId).order('date', { ascending: false }).limit(200);
    if (error) throw error;
    const prompt = `Identifique padrões de gastos. JSON: { "padroes": [], "desperdicios_ocultos": [], "oportunidades": [] }`;
    const res = await callGeminiWithRetry(prompt);
    return { padroes: res.padroes, desperdicios_ocultos: res.desperdicios_ocultos, oportunidades: res.oportunidades };
}
