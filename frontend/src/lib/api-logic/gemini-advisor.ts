import { geminiClient, preprocessTransactions } from '@/lib/gemini-client';
import { createAuthClient } from './supabase-admin';

export interface FinancialAnalysis {
    gastos_por_categoria: Record<string, number>;
    desperdícios: string[];
    insights: string[];
    nota_geral: number;
}

export async function analyzeFinances(userId: string, startDate: string, endDate: string, token: string): Promise<FinancialAnalysis> {
    const userSupabase = createAuthClient(token);
    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*, beneficiaries(default_category)')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false })
        .limit(200);

    if (error) throw new Error(`Erro ao buscar transações: ${error.message}`);
    if (!transactions || transactions.length === 0) {
        return { gastos_por_categoria: {}, desperdícios: [], insights: ['Sem transações no período'], nota_geral: 0 };
    }

    // Map effective categories before preprocessing
    const mappedTxs = transactions.map((t: any) => ({
        ...t,
        category: t.category_override || t.beneficiaries?.default_category || t.category || 'Outros'
    }));

    // Preprocess for token optimization
    const data = preprocessTransactions(mappedTxs, `${startDate} a ${endDate}`);

    const prompt = `Você é um consultor financeiro direto. Analise:
Receitas: R$ ${data.summary.totalRevenue.toFixed(2)} | Despesas: R$ ${data.summary.totalExpenses.toFixed(2)} | Saldo: R$ ${data.summary.balance.toFixed(2)}
Categorias: ${JSON.stringify(data.byCategory)}
Top gastos: ${data.topExpenses.map(e => `${e.description}: R$ ${e.amount.toFixed(2)}`).join(', ')}
Anomalias: ${data.anomalies.length > 0 ? data.anomalies.map(a => `${a.description}: R$ ${a.amount.toFixed(2)}`).join(', ') : 'Nenhuma'}

Retorne JSON: { "gastos_por_categoria": { "categoria": valor }, "desperdícios": ["texto"], "insights": ["texto"], "nota_geral": 0-10 }`;

    try {
        const result = await geminiClient.generateJSON<FinancialAnalysis>(prompt, {
            maxOutputTokens: 2048,
            temperature: 0.5
        });

        return {
            gastos_por_categoria: result.data.gastos_por_categoria || {},
            desperdícios: result.data.desperdícios || [],
            insights: result.data.insights || [],
            nota_geral: result.data.nota_geral || 5,
        };
    } catch (error: any) {
        console.error('Gemini analysis error:', error.message);
        return { gastos_por_categoria: {}, desperdícios: [`Erro: ${error.message}`], insights: ['Falha na análise IA'], nota_geral: 5 };
    }
}

export async function generateFinancialAdvice(userId: string, year: number, month: number, token: string): Promise<string> {
    const userSupabase = createAuthClient(token);
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    const { data: transactions, error } = await userSupabase
        .from('transactions')
        .select('*, beneficiaries(default_category)')
        .eq('user_id', userId)
        .gte('date', startDate)
        .lte('date', endDate);

    if (error) throw new Error(`Erro ao buscar dados: ${error.message}`);
    if (!transactions || transactions.length === 0) return "Não encontrei transações para este mês.";

    // Map effective categories before preprocessing
    const mappedTxs = transactions.map((t: any) => ({
        ...t,
        category: t.category_override || t.beneficiaries?.default_category || t.category || 'Outros'
    }));

    const data = preprocessTransactions(mappedTxs, `${month}/${year}`);

    const prompt = `Você é o Alpha Advisor. Analise o mês ${month}/${year}:
Receitas: R$ ${data.summary.totalRevenue.toFixed(2)} | Despesas: R$ ${data.summary.totalExpenses.toFixed(2)} | Saldo: R$ ${data.summary.balance.toFixed(2)}
Top gastos: ${data.topExpenses.map(e => `- ${e.description}: R$ ${e.amount.toFixed(2)}`).join('\n')}
Categorias: ${Object.entries(data.byCategory).map(([c, d]) => `${c}: R$ ${d.total.toFixed(2)}`).join(', ')}

Responda em Markdown com: 1. Resumo Executivo, 2. Alertas de Desperdício, 3. Plano de Ação.`;

    const result = await geminiClient.generate(prompt, { maxOutputTokens: 2048 });
    return result.text;
}
