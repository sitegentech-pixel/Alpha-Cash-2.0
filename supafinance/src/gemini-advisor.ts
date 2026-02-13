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

export interface FinancialAnalysis {
  gastos_por_categoria: Record<string, number>;
  desperdícios: string[];
  insights: string[];
  nota_geral: number;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Clean Gemini response to extract valid JSON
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
 * Call Gemini with robust error handling and retry mechanism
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

      // Check if blocked by safety
      if (response.promptFeedback?.blockReason) {
        throw new Error(`Bloqueado por segurança: ${response.promptFeedback.blockReason}`);
      }

      // Check finish reason
      const candidate = response.candidates?.[0];
      if (!candidate) {
        throw new Error('Nenhuma resposta gerada');
      }

      console.log(`📊 [Gemini] Finish Reason: ${candidate.finishReason}`);

      if (candidate.finishReason === 'SAFETY') {
        console.error('⛔ [Gemini] Resposta bloqueada por filtro de segurança');
        throw new Error('Conteúdo bloqueado por filtro de segurança');
      }

      const responseText = response.text();
      console.log('✅ [Gemini] Resposta recebida com sucesso');

      // Parse JSON
      const cleanedJSON = cleanGeminiJSON(responseText);
      const parsed = JSON.parse(cleanedJSON);

      return parsed;

    } catch (error: any) {
      console.error(`❌ [Gemini] Erro na tentativa ${attempt}:`, error.message);

      if (attempt < maxRetries && (error instanceof SyntaxError || error.message.includes('fetch'))) {
        console.log('🔄 Tentando novamente...');
        await new Promise(resolve => setTimeout(resolve, 1000));
        continue;
      }

      if (attempt === maxRetries) {
        throw error;
      }
    }
  }

  throw new Error('Falha após todas as tentativas');
}

// ============================================
// MAIN ANALYSIS FUNCTION
// ============================================

/**
 * Analisa transações financeiras usando Gemini 1.5 Flash
 * 
 * @param userId - ID do usuário no Supabase
 * @param startDate - Data inicial (YYYY-MM-DD)
 * @param endDate - Data final (YYYY-MM-DD)
 * @param token - JWT token do Supabase Auth
 * @returns Análise financeira com categorias, insights e nota
 */
export async function analyzeFinances(
  userId: string,
  startDate: string,
  endDate: string,
  token: string
): Promise<FinancialAnalysis> {
  console.log(`📅 [Analyze Finances] Iniciando para o período ${startDate} a ${endDate}`);

  const userSupabase = createClient(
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
      gastos_por_categoria: {},
      desperdícios: [],
      insights: ['Sem transações no período para análise'],
      nota_geral: 0,
    };
  }

  // Anonymous summary for Gemini
  const summary = transactions.slice(0, 30).map((t: any) => ({
    data: t.date,
    tipo: t.type === 'CREDIT' ? 'entrada' : 'saida',
    valor: parseFloat(t.amount).toFixed(2),
    categoria: t.category || 'Não definida',
    desc: t.description.substring(0, 50)
  }));

  // Calculate totals
  const totalCredits = transactions
    .filter((t: any) => t.type === 'CREDIT')
    .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);

  const totalDebits = transactions
    .filter((t: any) => t.type === 'DEBIT')
    .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);

  console.log(`💰 Entradas: R$ ${totalCredits.toFixed(2)} | Saídas: R$ ${totalDebits.toFixed(2)}`);

  const prompt = `Você é um consultor financeiro direto e honesto. Analise os seguintes dados:

RESUMO DO PERÍODO:
- Total de Entradas: R$ ${totalCredits.toFixed(2)}
- Total de Saídas: R$ ${totalDebits.toFixed(2)}
- Saldo Líquido: R$ ${(totalCredits - totalDebits).toFixed(2)}

TRANSAÇÕES (Amostra):
${JSON.stringify(summary, null, 2)}

Retorne APENAS um objeto JSON válido no formato:
{
  "gastos_por_categoria": { "Categoria A": valor, "Categoria B": valor },
  "desperdícios": ["item com valor"],
  "insights": ["observação acionável"],
  "nota_geral": número de 0 a 10
}

IMPORTANTE: 
- Seja honesto e direto.
- Identifique desperdícios reais.
- A nota deve refletir a saúde financeira real (0=crítico, 10=excelente).
- Retorne APENAS o JSON.`;

  try {
    const geminiAnalysis = await callGeminiWithRetry(prompt);

    console.log('✅ [Analyze Finances] Concluída com sucesso');

    return {
      gastos_por_categoria: geminiAnalysis.gastos_por_categoria || {},
      desperdícios: geminiAnalysis.desperdícios || [],
      insights: geminiAnalysis.insights || [],
      nota_geral: geminiAnalysis.nota_geral || 5,
    };

  } catch (error: any) {
    console.error('❌ [Analyze Finances] Erro final:', error.message);

    // Fallback
    return {
      gastos_por_categoria: {},
      desperdícios: [`⚠️ Falha na análise inteligente: ${error.message}`],
      insights: ['Não foi possível gerar insights automáticos neste momento.'],
      nota_geral: 5,
    };
  }
}

/**
 * Gera conselhos financeiros em formato Markdown usando Gemini 1.5 Flash
 */
export async function generateFinancialAdvice(
  userId: string,
  year: number,
  month: number,
  token: string
): Promise<string> {
  console.log(`🤖 [Generate Advice] Iniciando análise para ${month}/${year}`);

  const clientOptions: any = {};
  if (token) {
    clientOptions.global = {
      headers: {
        Authorization: `Bearer ${token}`
      }
    };
  }

  const userSupabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
    clientOptions
  );

  // 1. Buscar transações do mês
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = new Date(year, month, 0).toISOString().split('T')[0];

  const { data: transactions, error } = await userSupabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .gte('date', startDate)
    .lte('date', endDate);

  if (error) throw new Error(`Erro ao buscar dados: ${error.message}`);

  if (!transactions || transactions.length === 0) {
    return "Não encontrei transações para este mês. Importe alguns dados para que eu possa te ajudar! 📊";
  }

  // 2. Calcular Metadados (Contexto Real)
  const entriesCount = transactions.filter(t => t.type === 'CREDIT').length;
  const entriesTotal = transactions.filter(t => t.type === 'CREDIT')
    .reduce((s, t) => s + parseFloat(t.amount || 0), 0);

  const exitsCount = transactions.filter(t => t.type === 'DEBIT').length;
  const exitsTotal = transactions.filter(t => t.type === 'DEBIT')
    .reduce((s, t) => s + parseFloat(t.amount || 0), 0);

  const topSpending = transactions
    .filter(t => t.type === 'DEBIT')
    .sort((a, b) => parseFloat(b.amount) - parseFloat(a.amount))
    .slice(0, 5)
    .map(t => `- **${t.description}**: R$ ${parseFloat(t.amount).toFixed(2)} (${new Date(t.date).toLocaleDateString('pt-BR')})`);

  // 3. Prompt Rico
  const prompt = `Você é o Alpha Advisor, um mentor financeiro inteligente e direto. 
Sua missão é dar insights acionáveis sobre os gastos do usuário.

CONTEXTO REAL DO MÊS (${month}/${year}):
- **Entradas**: R$ ${entriesTotal.toFixed(2)} (${entriesCount} transações)
- **Saídas**: R$ ${exitsTotal.toFixed(2)} (${exitsCount} transações)
- **Saldo Líquido**: R$ ${(entriesTotal - exitsTotal).toFixed(2)}

MAIORES GASTOS NO PERÍODO:
${topSpending.join('\n')}

ESTRUTURA DA RESPOSTA (Obrigatório dar em MARKDOWN):
1. **Resumo Executivo**: Como foi a saúde financeira desse mês? (1 parágrafo)
2. **Alertas de Desperdício**: Algum gasto repetitivo ou alto demais?
3. **Plano de Ação**: 3 passos práticos para economizar no próximo mês.

REGRAS CRÍTICAS:
- Mantenha a resposta em português do Brasil.
- Use negrito para destacar valores e categorias.
- Seja empático, mas fale a verdade sobre os gastos.
- Retorne apenas o texto formatado em Markdown, sem blocos de código (exceto se for para realçar algo).`;

  // 4. Chamar Gemini (Flash 1.5)
  const model = genAI.getGenerativeModel({ model: 'gemini-flash-latest' });

  try {
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    console.log('✅ [Generate Advice] Conselho gerado com sucesso.');
    return responseText;
  } catch (err: any) {
    console.error('❌ [Generate Advice] Erro no Gemini:', err.message);
    throw new Error('Ocorreu um erro ao consultar o oráculo financeiro. Tente novamente.');
  }
}