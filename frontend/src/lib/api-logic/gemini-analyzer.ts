import { geminiClient, preprocessTransactions } from '@/lib/gemini-client';
import { createAuthClient } from './supabase-admin';

export interface MonthlyAnalysis {
    resumo: string;
    entradas_vs_saidas: { entradas: number; saidas: number; saldo: number };
    categorias_top: Array<{ categoria: string; total: number; percentual: number; transacoes: number }>;
    desperdicios: string[];
    insights: string[];
    nota: number;
}

export interface YearlyAnalysis {
    resumo_ano: string;
    total_ano: { entradas: number; saidas: number; saldo: number };
    tendencia: string;
    categorias_ano: Array<{ categoria: string; total: number }>;
    nota_geral: number;
    previsao_proximo_ano?: string;
}

export interface AutoInsights {
    padroes: string[];
    desperdicios_ocultos: Array<{ tipo: string; valor_mensal: number; sugestao: string }>;
    oportunidades: string[];
}

export async function analyzeMonthly(userId: string, year: number, month: number, token: string): Promise<MonthlyAnalysis> {
    const userSupabase = createAuthClient(token);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*, beneficiaries(default_category)')
        .eq('user_id', userId)
        .gte('date', startDate).lte('date', endDate)
        .order('date', { ascending: false }).limit(200);

    if (error) throw new Error(`Erro: ${error.message}`);
    if (!transactions || transactions.length === 0) {
        return { resumo: 'Sem dados', entradas_vs_saidas: { entradas: 0, saidas: 0, saldo: 0 }, categorias_top: [], desperdicios: [], insights: [], nota: 0 };
    }

    // Map effective categories before preprocessing
    const mappedTxs = transactions.map((t: any) => ({
        ...t,
        category: t.category_override || t.beneficiaries?.default_category || t.category || 'Outros'
    }));

    const data = preprocessTransactions(mappedTxs, `${month}/${year}`);

    const prompt = `Analise o mês ${month}/${year}:
Receitas: R$ ${data.summary.totalRevenue.toFixed(2)} | Despesas: R$ ${data.summary.totalExpenses.toFixed(2)}
Categorias: ${Object.entries(data.byCategory).map(([c, d]) => `${c}: R$ ${d.total.toFixed(2)} (${d.count}x)`).join(', ')}
Top gastos: ${data.topExpenses.slice(0, 5).map(e => `${e.description}: R$ ${e.amount.toFixed(2)}`).join(', ')}
Anomalias: ${data.anomalies.length > 0 ? data.anomalies.map(a => `${a.description}: R$ ${a.amount.toFixed(2)}`).join(', ') : 'Nenhuma'}

JSON: { "resumo": "texto curto", "desperdicios": ["texto"], "insights": ["texto"], "nota": 0-10 }`;

    try {
        const result = await geminiClient.generateJSON<{ resumo: string; desperdicios: string[]; insights: string[]; nota: number }>(prompt, {
            maxOutputTokens: 2048,
            temperature: 0.5
        });

        const cats = Object.entries(data.byCategory)
            .map(([categoria, d]) => ({
                categoria,
                total: d.total,
                percentual: Math.round((d.total / data.summary.totalExpenses) * 100),
                transacoes: d.count
            }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 5);

        return {
            resumo: result.data.resumo || 'Análise concluída',
            entradas_vs_saidas: {
                entradas: data.summary.totalRevenue,
                saidas: data.summary.totalExpenses,
                saldo: data.summary.balance
            },
            categorias_top: cats,
            desperdicios: result.data.desperdicios || [],
            insights: result.data.insights || [],
            nota: result.data.nota || 5
        };
    } catch {
        return {
            resumo: 'Análise parcial (IA indisponível)',
            entradas_vs_saidas: { entradas: data.summary.totalRevenue, saidas: data.summary.totalExpenses, saldo: data.summary.balance },
            categorias_top: Object.entries(data.byCategory).map(([cat, d]) => ({
                categoria: cat, total: d.total,
                percentual: Math.round((d.total / data.summary.totalExpenses) * 100),
                transacoes: d.count
            })).sort((a, b) => b.total - a.total).slice(0, 5),
            desperdicios: [], insights: ['IA indisponível — dados locais apresentados'], nota: 5
        };
    }
}

export async function analyzeYearly(userId: string, year: number, token: string): Promise<YearlyAnalysis> {
    const userSupabase = createAuthClient(token);
    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*, beneficiaries(default_category)')
        .eq('user_id', userId)
        .gte('date', `${year}-01-01`).lte('date', `${year}-12-31`).limit(1000);

    if (error) throw error;
    if (!transactions || transactions.length === 0) {
        return { resumo_ano: 'Sem dados', total_ano: { entradas: 0, saidas: 0, saldo: 0 }, tendencia: 'N/A', categorias_ano: [], nota_geral: 0 };
    }

    // Map effective categories before preprocessing
    const mappedTxs = transactions.map((t: any) => ({
        ...t,
        category: t.category_override || t.beneficiaries?.default_category || t.category || 'Outros'
    }));

    const data = preprocessTransactions(mappedTxs, String(year));

    const trendInfo = data.monthlyTrend
        ? data.monthlyTrend.map(m => `${m.month}: +${m.revenue.toFixed(0)}/-${m.expenses.toFixed(0)}`).join(', ')
        : '';

    const prompt = `Analise o ano ${year}:
Receitas: R$ ${data.summary.totalRevenue.toFixed(2)} | Despesas: R$ ${data.summary.totalExpenses.toFixed(2)}
Tendência mensal: ${trendInfo}
Categorias: ${Object.entries(data.byCategory).slice(0, 5).map(([c, d]) => `${c}: R$ ${d.total.toFixed(2)}`).join(', ')}

JSON: { "resumo_ano": "texto", "tendencia": "texto", "nota_geral": 0-10 }`;

    try {
        const result = await geminiClient.generateJSON<{ resumo_ano: string; tendencia: string; nota_geral: number }>(prompt, {
            maxOutputTokens: 2048,
            temperature: 0.5
        });

        return {
            resumo_ano: result.data.resumo_ano,
            total_ano: { entradas: data.summary.totalRevenue, saidas: data.summary.totalExpenses, saldo: data.summary.balance },
            tendencia: result.data.tendencia,
            categorias_ano: Object.entries(data.byCategory).map(([cat, d]) => ({ categoria: cat, total: d.total })),
            nota_geral: result.data.nota_geral
        };
    } catch {
        return {
            resumo_ano: 'Análise parcial',
            total_ano: { entradas: data.summary.totalRevenue, saidas: data.summary.totalExpenses, saldo: data.summary.balance },
            tendencia: 'IA indisponível', categorias_ano: [], nota_geral: 5
        };
    }
}

export async function generateAutoInsights(userId: string, token: string): Promise<AutoInsights> {
    const userSupabase = createAuthClient(token);
    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*, beneficiaries(default_category)')
        .eq('user_id', userId)
        .order('date', { ascending: false }).limit(300);

    if (error) throw error;
    if (!transactions || transactions.length === 0) {
        return { padroes: [], desperdicios_ocultos: [], oportunidades: [] };
    }

    // Map effective categories before preprocessing
    const mappedTxs = transactions.map((t: any) => ({
        ...t,
        category: t.category_override || t.beneficiaries?.default_category || t.category || 'Outros'
    }));

    const data = preprocessTransactions(mappedTxs, 'Histórico recente');

    const prompt = `Identifique padrões nos dados:
Total: R$ ${data.summary.totalRevenue.toFixed(2)} receitas / R$ ${data.summary.totalExpenses.toFixed(2)} despesas
Categorias: ${Object.entries(data.byCategory).map(([c, d]) => `${c}: R$ ${d.total.toFixed(2)} (${d.count}x)`).join(', ')}
Top gastos: ${data.topExpenses.slice(0, 5).map(e => `${e.description}: R$ ${e.amount.toFixed(2)}`).join(', ')}

JSON: { "padroes": ["texto"], "desperdicios_ocultos": [{ "tipo": "", "valor_mensal": 0, "sugestao": "" }], "oportunidades": ["texto"] }`;

    try {
        const result = await geminiClient.generateJSON<AutoInsights>(prompt, {
            maxOutputTokens: 2048,
            temperature: 0.5
        });
        return {
            padroes: result.data.padroes || [],
            desperdicios_ocultos: result.data.desperdicios_ocultos || [],
            oportunidades: result.data.oportunidades || []
        };
    } catch {
        return { padroes: ['IA indisponível'], desperdicios_ocultos: [], oportunidades: [] };
    }
}
