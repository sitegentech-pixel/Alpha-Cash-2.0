import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { supabase } from './supabase';
import { parseNubankCSV } from './parse-nubank';
import { parsePicPayPDF } from './parse-picpay';
import { analyzeFinances } from './gemini-advisor';
import { analyzeMonthly, analyzeYearly, generateAutoInsights } from './gemini-analyzer';
import { createGoal, getGoalsStatus } from './goals-service';
import { aiRoutes } from './ai-routes';
import 'dotenv/config';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

const app = Fastify({
  logger: true,
});

await app.register(cors, {
  origin: true,
});

await app.register(multipart, {
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
});

// Registrar rotas de IA
app.register(aiRoutes);

// ==================== ROTAS ====================

// Health check
app.get('/health', async () => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

// Helper para inserir transações
async function insertTransactions(transactions: any[], userId: string, accountName: string = 'Importação Manual') {
  // Criar ou encontrar conta local padrão para importação
  let { data: account } = await supabase
    .from('accounts')
    .select('*')
    .eq('user_id', userId)
    .eq('name', accountName)
    .single();

  if (!account) {
    const { data: newAccount, error: createError } = await supabase
      .from('accounts')
      .insert({ user_id: userId, name: accountName })
      .select()
      .single();

    if (createError) throw new Error(`Erro ao criar conta: ${createError.message}`);
    account = newAccount;
  }

  // Preparar transações para inserção
  const transactionsToInsert = transactions.map(t => ({
    account_id: account!.id,
    user_id: userId,
    date: t.date,
    description: t.description,
    amount: t.amount,
    type: t.type,
    counterparty_name: t.counterparty_name,
    counterparty_document: t.counterparty_document,
    counterparty_bank: t.counterparty_bank,
    external_id: t.external_id || `${t.date}-${t.description}-${t.amount}`, // Fallback if missing external_id
  }));

  // Upsert avoid duplicates
  const { data: inserted, error: insertError } = await supabase
    .from('transactions')
    .upsert(transactionsToInsert, {
      onConflict: 'external_id',
      ignoreDuplicates: true
    })
    .select();

  if (insertError) throw insertError;
  return inserted?.length || 0;
}

// POST /import - Upload e preview de transações
app.post('/import', async (request, reply) => {
  try {
    const data = await request.file();

    if (!data) {
      return reply.code(400).send({ error: 'Nenhum arquivo enviado' });
    }

    const userId = (data.fields?.userId as any)?.value as string;

    if (!userId) {
      return reply.code(401).send({ error: 'Nenhum User ID encontrado no envio do proxy.' });
    }

    const buffer = await data.toBuffer();
    const filename = data.filename.toLowerCase();

    console.log('📥 [FASTIFY] Recebendo arquivo:', filename);
    console.log('👤 [FASTIFY] User ID:', userId);

    let transactions;

    // Detectar tipo de arquivo e fazer parse
    if (filename.endsWith('.csv') || filename.includes('nubank')) {
      const content = buffer.toString('utf-8');
      transactions = parseNubankCSV(content);
    } else if (filename.endsWith('.pdf')) {
      transactions = await parsePicPayPDF(buffer);
    } else {
      return reply.code(400).send({
        error: 'Banco não suportado. Use Nubank CSV ou PicPay PDF.'
      });
    }

    // Inserir transações no Supabase
    const accountName = filename.includes('nubank') ? 'Nubank' : filename.includes('picpay') ? 'PicPay' : 'Carteira';
    const inserted = await insertTransactions(transactions, userId, accountName);

    return reply.send({
      success: true,
      transactionsInserted: inserted,
      totalFound: transactions.length,
      message: `${inserted} transações processadas com sucesso.`,
    });

  } catch (error: any) {
    console.error('❌ [FASTIFY] Erro ao processar arquivo:', error);
    return reply.code(500).send({
      error: 'Erro ao processar arquivo',
      details: error.message
    });
  }
});

// POST /transactions/confirm - Salvar transações no banco
app.post<{
  Body: {
    account_name: string;
    transactions: any[];
  }
}>('/transactions/confirm', async (request, reply) => {
  try {
    const { account_name, transactions } = request.body;

    if (!account_name || !transactions || transactions.length === 0) {
      return reply.code(400).send({
        error: 'account_name e transactions são obrigatórios'
      });
    }

    // Pegar usuário do header Authorization (JWT do Supabase)
    const authHeader = request.headers.authorization;
    let userId: string;
    let token: string | undefined;

    if (authHeader) {
      token = authHeader.replace('Bearer ', '');
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user) {
        return reply.code(401).send({ error: 'Token inválido' });
      }
      userId = user.id;
    } else {
      // Fallback para desenvolvimento local: pega o primeiro usuário encontrado
      const { data: users, error: userError } = await supabase.from('accounts').select('user_id').limit(1);
      if (userError || !users?.[0]?.user_id) {
        return reply.code(401).send({ error: 'Token de autenticação necessário e nenhum usuário local encontrado' });
      }
      userId = users[0].user_id;
    }

    // IMPORTANTE: Criar client. Se tiver token, usa o do usuário (para RLS).
    // Se não tiver, usa o admin client já inicializado no topo do arquivo.
    const { createClient } = await import('@supabase/supabase-js');
    const userSupabase = token
      ? createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
        global: { headers: { Authorization: `Bearer ${token}` } }
      })
      : supabase; // O client global 'supabase' usa service_role_key no backend? 
    // Verificando supabase.ts...

    let query = userSupabase
      .from('transactions')
      .select('*, accounts(name)')
      .eq('user_id', userId);

    // Criar ou encontrar conta
    let { data: account, error: accountError } = await userSupabase
      .from('accounts')
      .select('*')
      .eq('user_id', userId)
      .eq('name', account_name)
      .single();

    if (!account) {
      const { data: newAccount, error: createError } = await userSupabase
        .from('accounts')
        .insert({ user_id: userId, name: account_name })
        .select()
        .single();

      if (createError) {
        throw new Error(`Erro ao criar conta: ${createError.message}`);
      }
      account = newAccount;
    }

    // Preparar transações para inserção
    const transactionsToInsert = transactions.map(t => ({
      account_id: account!.id,
      user_id: userId,
      date: t.date,
      description: t.description,
      amount: t.amount,
      type: t.type,
      counterparty_name: t.counterparty_name,
      counterparty_document: t.counterparty_document,
      counterparty_bank: t.counterparty_bank,
      external_id: t.external_id,
    }));

    // Inserir transações (upsert para evitar duplicatas)
    const { data: inserted, error: insertError } = await userSupabase
      .from('transactions')
      .upsert(transactionsToInsert, {
        onConflict: 'external_id',
        ignoreDuplicates: true
      })
      .select();

    return {
      success: true,
      account: account.name,
      inserted: inserted?.length || 0,
      total: transactions.length,
    };

  } catch (error: any) {
    console.error('Erro ao salvar transações:', error);
    return reply.code(500).send({
      error: 'Erro ao salvar transações',
      details: error.message
    });
  }
});

// POST /analyze - Análise financeira com Gemini (Markdown)
app.post<{
  Body: {
    month: number;
    year: number;
  }
}>('/analyze', async (request, reply) => {
  try {
    const { month, year } = request.body;

    if (!month || !year) {
      return reply.code(400).send({
        error: 'month e year são obrigatórios'
      });
    }

    // Autenticação opcional para dev
    const authHeader = request.headers.authorization;
    let userId: string;
    let token: string;

    if (authHeader) {
      token = authHeader.replace('Bearer ', '');
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user) {
        return reply.code(401).send({ error: 'Token inválido' });
      }
      userId = user.id;
    } else {
      // Fallback para dev
      const { data: users } = await supabase.from('accounts').select('user_id').limit(1);
      userId = users?.[0]?.user_id || '';
      token = ''; // Token vazio se desabilitado backend
    }

    // Gerar conselho via Gemini Advisor (Markdown)
    const { generateFinancialAdvice } = await import('./gemini-advisor');
    const advice = await generateFinancialAdvice(userId, year, month, token);

    return {
      success: true,
      advice,
    };

  } catch (error: any) {
    console.error('Erro ao analisar finanças:', error);
    return reply.code(500).send({
      error: 'Erro ao analisar finanças',
      details: error.message
    });
  }
});

// GET /transactions - Listar transações
app.get<{
  Querystring: {
    start_date?: string;
    end_date?: string;
    category?: string;
  }
}>('/transactions', async (request, reply) => {
  try {
    const { start_date, end_date, category } = request.query;

    // Autenticação opcional para dev
    const authHeader = request.headers.authorization;
    let userId: string;
    let token: string | undefined;

    if (authHeader) {
      token = authHeader.replace('Bearer ', '');
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user) {
        return reply.code(401).send({ error: 'Token inválido' });
      }
      userId = user.id;
    } else {
      const { data: users } = await supabase.from('accounts').select('user_id').limit(1);
      userId = users?.[0]?.user_id || '';
    }

    // IMPORTANTE: Criar client. Se tiver token, usa o do usuário (para RLS).
    // Se não tiver, usa o admin client já inicializado no topo do arquivo.
    const { createClient } = await import('@supabase/supabase-js');
    const userSupabase = token
      ? createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
        global: { headers: { Authorization: `Bearer ${token}` } }
      })
      : supabase;

    // Construir query
    let query = userSupabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (start_date) {
      query = query.gte('date', start_date);
    }
    if (end_date) {
      query = query.lte('date', end_date);
    }
    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return {
      success: true,
      transactions: data,
      total: data?.length || 0,
    };

  } catch (error: any) {
    console.error('Erro ao buscar transações:', error);
    return reply.code(500).send({
      error: 'Erro ao buscar transações',
      details: error.message
    });
  }
});

// ==================== GEMINI ANALYSIS & GOALS ====================

// Helper: Get user from token
async function getUserFromToken(request: any) {
  const authHeader = request.headers.authorization;
  if (!authHeader) throw new Error('Token necessário');

  const token = authHeader.replace('Bearer ', '');
  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) throw new Error('Token inválido');
  return { user, token };
}

// Análise mensal
app.post<{ Body: { year: number; month: number } }>('/analyze/monthly', async (request, reply) => {
  try {
    const { year, month } = request.body;
    const { user, token } = await getUserFromToken(request);

    const analysis = await analyzeMonthly(user.id, year, month, token);

    return { success: true, analysis };
  } catch (error: any) {
    return reply.code(500).send({ error: error.message });
  }
});

// Análise anual
app.post<{ Body: { year: number } }>('/analyze/yearly', async (request, reply) => {
  try {
    const { year } = request.body;
    const { user, token } = await getUserFromToken(request);

    const analysis = await analyzeYearly(user.id, year, token);

    return { success: true, analysis };
  } catch (error: any) {
    return reply.code(500).send({ error: error.message });
  }
});

// Insights automáticos
app.post('/analyze/insights', async (request, reply) => {
  try {
    const { user, token } = await getUserFromToken(request);

    const insights = await generateAutoInsights(user.id, token);

    return { success: true, insights };
  } catch (error: any) {
    return reply.code(500).send({ error: error.message });
  }
});

// Criar meta
app.post<{ Body: { category: string; target_amount: number; period: 'monthly' | 'yearly' } }>(
  '/goals',
  async (request, reply) => {
    try {
      const { category, target_amount, period } = request.body;
      const { user, token } = await getUserFromToken(request);

      const goal = await createGoal(user.id, category, target_amount, period, token);

      return { success: true, goal };
    } catch (error: any) {
      return reply.code(500).send({ error: error.message });
    }
  }
);

// Status das metas
app.get('/goals/status', async (request, reply) => {
  try {
    const { user, token } = await getUserFromToken(request);

    const status = await getGoalsStatus(user.id, token);

    return { success: true, metas: status };
  } catch (error: any) {
    return reply.code(500).send({ error: error.message });
  }
});

// ==================== START SERVER ====================

try {
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
