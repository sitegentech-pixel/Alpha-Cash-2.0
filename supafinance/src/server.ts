import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fastifyRedis from '@fastify/redis';
import geminiRateLimit from './plugins/geminiRateLimit.js';
import { supabase, supabaseAdmin, asyncLocalStorage } from './supabase';
import { parseNubankCSV } from './parse-nubank';
import { parsePicPayPDF } from './parse-picpay';
import { parseInterCSV } from './parse-inter';
import { parsePluxeePDF } from './parse-pluxee';
import { parseBBPDF } from './parse-bb';
import { parseCaixaPDF } from './parse-caixa';
import { analyzeFinances } from './gemini-advisor';
import { analyzeMonthly, analyzeYearly, generateAutoInsights } from './gemini-analyzer';
import { createGoal, getGoalsStatus } from './goals-service';
import { aiRoutes } from './ai-routes';
import alertRoutes from './alert-routes';
import profileRoutes from './profile-routes';
import 'dotenv/config';
import { startRecurringCron, processBacklogRecurrences } from './cron/process-recurring';

import helmet from '@fastify/helmet';
import { rateLimitMiddleware } from './middleware/rate-limit';
import { csrfMiddleware, generateCSRFToken } from './middleware/csrf';
import { securityHeadersMiddleware } from './middleware/security-headers';
import { validationMiddleware } from './middleware/validation';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

const app = Fastify({
  logger: true,
});

// Registrar Helmet
await app.register(helmet, {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://*.supabase.co"]
    },
  },
});

// Redis + Gemini rate limit (após helmet, antes das rotas)
await app.register(fastifyRedis, {
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  closeClient: true,
});

await app.register(geminiRateLimit);

await app.register(cors, {
  origin: process.env.NODE_ENV === 'production'
    ? 'https://alphacash.com.br' // Replace with real domain later if needed
    : ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
});

await app.register(multipart, {
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
});

// Middleware de Autenticação JWT Global
app.addHook('onRequest', async (request, reply) => {
  // Pular auth para rotas públicas
  if (request.url === '/' || request.url === '/health' || request.url === '/api/csrf-token') return;

  const authHeader = request.headers.authorization;
  if (!authHeader) {
    return reply.code(401).send({ error: 'Cabeçalho Authorization ausente' });
  }

  const token = authHeader.replace('Bearer ', '');

  // Use supabaseAdmin (service_role) to validate user JWTs — the anon key client
  // cannot reliably validate tokens depending on Supabase project settings.
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

  if (error || !user) {
    console.error('[Auth] Token validation failed:', error?.message);
    return reply.code(401).send({ error: 'Token inválido ou expirado' });
  }

  (request as any).userId = user.id;
  (request as any).supabaseToken = token;

  // Propaga o token de forma transparente para todas as chamadas assíncronas
  asyncLocalStorage.enterWith({ token });
});

// Hooks de Segurança Globais
app.addHook('onRequest', securityHeadersMiddleware);
app.addHook('preHandler', rateLimitMiddleware);
app.addHook('preHandler', validationMiddleware);
app.addHook('preHandler', csrfMiddleware);

// Rota para CSRF
app.get('/api/csrf-token', async (request, reply) => {
  const userId = (request as any).userId || 'anonymous';
  const token = generateCSRFToken(userId);
  return reply.send({ csrf_token: token });
});

// Registrar rotas de IA
app.register(aiRoutes);

// Registrar rotas de Alertas Proativos
app.register(alertRoutes, { prefix: '/api/alerts' });

// Registrar rotas de Perfil (AI Insights)
app.register(profileRoutes, { prefix: '/api/profiles' });

// ==================== ROTAS ====================

// Health check
app.get('/health', async () => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

// Helper para inserir transações
async function insertTransactions(transactions: any[], userId: string, accountName: string = 'Importação Manual') {
  // Criar ou encontrar conta local padrão para importação
  let { data: account } = await supabaseAdmin
    .from('accounts')
    .select('*')
    .eq('user_id', userId)
    .eq('name', accountName)
    .single();

  if (!account) {
    const { data: newAccount, error: createError } = await supabaseAdmin
      .from('accounts')
      .insert({ user_id: userId, name: accountName })
      .select()
      .eq('user_id', userId)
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
    category: t.category,
    month: t.month,
    is_internal_transfer: t.is_internal_transfer,
    external_id: t.external_id || `${t.date}-${t.description}-${t.amount}`,
  }));

  // Upsert avoid duplicates
  const { data: inserted, error: insertError } = await supabaseAdmin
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

    const userId = (request as any).userId;

    const buffer = await data.toBuffer();
    const filename = data.filename.toLowerCase();

    console.log('📥 [FASTIFY] Recebendo arquivo:', filename);
    console.log('👤 [FASTIFY] User ID:', userId);

    let transactions;
    let accountName: string;

    // Detectar tipo de arquivo e fazer parse
    // ── CSV parsers ──────────────────────────────────────────────────────────
    if (filename.includes('nubank') || (filename.endsWith('.csv') && !filename.includes('inter') && !filename.includes('extrato'))) {
      const content = buffer.toString('utf-8');
      transactions = parseNubankCSV(content);
      accountName = 'nubank';
    } else if (filename.includes('inter') || filename.includes('extrato-')) {
      const content = buffer.toString('utf-8');
      transactions = parseInterCSV(content);
      accountName = 'inter';
      // ── PDF parsers ──────────────────────────────────────────────────────────
    } else if (filename.endsWith('.pdf') && filename.includes('picpay')) {
      transactions = await parsePicPayPDF(buffer);
      accountName = 'picpay';
    } else if (filename.endsWith('.pdf') && (filename.includes('pluxee') || filename.includes('multibeneficio'))) {
      transactions = await parsePluxeePDF(buffer);
      accountName = 'pluxee';
    } else if (
      filename.endsWith('.pdf') &&
      (
        filename.includes('bb') ||
        filename.includes('banco_brasil') ||
        filename.includes('banco-brasil') ||
        filename.includes('bancobrasil') ||
        filename.includes('banco do brasil') ||
        filename.includes('banco brasil')
      )
    ) {
      transactions = await parseBBPDF(buffer);
      accountName = 'bb';
    } else if (
      filename.endsWith('.pdf') &&
      (
        filename.includes('caixa') ||
        filename.includes('cef') ||
        filename.includes('caixa_economica') ||
        filename.includes('caixa-economica')
      )
    ) {
      transactions = await parseCaixaPDF(buffer);
      accountName = 'caixa';
    } else if (filename.endsWith('.pdf')) {
      // Content-based detection fallback — auto-detect bank from PDF text
      let content = '';
      try {
        const pdfParse = (await import('pdf-parse')).default;
        const pdfData = await pdfParse(buffer);
        content = pdfData.text;
      } catch { /* ignore errors during detection */ }

      if (content.includes('Extrato de Conta Corrente') || content.includes('Ag. origem') || content.includes('Banco do Brasil')) {
        transactions = await parseBBPDF(buffer);
        accountName = 'bb';
      } else if (
        content.includes('Extrato por período') ||
        content.includes('CAIXA ECONOMICA FEDERAL') ||
        (content.toUpperCase().includes('CAIXA') && content.includes('Histórico/Complemento'))
      ) {
        transactions = await parseCaixaPDF(buffer);
        accountName = 'caixa';
      } else {
        transactions = await parsePicPayPDF(buffer);
        accountName = 'picpay';
      }
    } else {
      return reply.code(400).send({
        error: 'Banco não suportado.',
        details: 'Formatos aceitos: Nubank (CSV), Banco Inter (CSV), PicPay (PDF), Pluxee (PDF), Banco do Brasil (PDF), Caixa Econômica Federal (PDF).',
        hint: 'Renomeie o arquivo incluindo o nome do banco caso a detecção automática falhe.'
      });
    }

    // Inserir transações no Supabase
    const inserted = await insertTransactions(transactions, userId, accountName);

    return reply.send({
      success: true,
      transactionsInserted: inserted,
      totalFound: transactions.length,
      message: `${inserted} transações processadas com sucesso.`,
      bank: accountName,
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

    const userId = (request as any).userId;

    // Criar ou encontrar conta
    let { data: account } = await supabaseAdmin
      .from('accounts')
      .select('*')
      .eq('user_id', userId)
      .eq('name', account_name)
      .single();

    if (!account) {
      const { data: newAccount, error: createError } = await supabaseAdmin
        .from('accounts')
        .insert({ user_id: userId, name: account_name })
        .select()
        .eq('user_id', userId)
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
      category: t.category,
      month: t.month,
      is_internal_transfer: t.is_internal_transfer,
      external_id: t.external_id,
    }));

    // Inserir transações (upsert para evitar duplicatas)
    const { data: inserted } = await supabaseAdmin
      .from('transactions')
      .upsert(transactionsToInsert, {
        onConflict: 'external_id',
        ignoreDuplicates: true
      })
      .select()
      .eq('user_id', userId);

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

    const userId = (request as any).userId;
    const token = (request as any).supabaseToken;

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

// GET /transactions/available-years - Listar anos
app.get('/transactions/available-years', async (request, reply) => {
  try {
    const userId = (request as any).userId;

    const { data: transactions, error } = await supabaseAdmin
      .from('transactions')
      .select('date')
      .eq('user_id', userId);

    if (error) throw error;

    const yearsSet = new Set<number>();
    if (transactions) {
      transactions.forEach(t => {
        if (t.date) {
          const year = parseInt(t.date.split('-')[0], 10);
          if (!isNaN(year)) yearsSet.add(year);
        }
      });
    }

    const currentYear = new Date().getFullYear();
    yearsSet.add(currentYear);

    const sortedYears = Array.from(yearsSet).sort((a, b) => b - a);

    return {
      success: true,
      years: sortedYears
    };
  } catch (error: any) {
    console.error('Erro ao buscar anos disponíveis:', error);
    return reply.code(500).send({
      error: 'Erro ao buscar anos disponíveis',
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
    const userId = (request as any).userId;

    let query = supabaseAdmin
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (start_date) query = query.gte('date', start_date);
    if (end_date) query = query.lte('date', end_date);
    if (category) query = query.eq('category', category);

    const { data, error } = await query;

    if (error) throw error;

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

// Helper: Get user from request (already authenticated by global hook)
async function getUserFromToken(request: any) {
  const userId = request.userId;
  const token = request.supabaseToken;
  if (!userId) throw new Error('Usuário não autenticado');
  return { user: { id: userId }, token };
}

// Helper: log de uso Gemini (fire-and-forget)
function logGeminiUsage(tenantId: string, endpoint: string, tokensUsed: number = 0) {
  supabaseAdmin
    .from('gemini_usage')
    .insert({ tenant_id: tenantId, endpoint, tokens_used: tokensUsed })
    .then(({ error }: { error: any }) => {
      if (error) console.error('[gemini_usage] insert failed:', error.message);
    });
}

// Análise mensal
app.post<{ Body: { year: number; month: number } }>('/analyze/monthly', async (request, reply) => {
  try {
    const { year, month } = request.body;
    const { user, token } = await getUserFromToken(request);

    const quota = await app.checkGeminiQuota(user.id);
    if (!quota.allowed) {
      return reply.code(429).send({ error: 'quota_exceeded', message: 'Limite de análises atingido', retryAfter: quota.retryAfter });
    }

    const analysis = await analyzeMonthly(user.id, year, month, token);
    logGeminiUsage(user.id, 'analyze_monthly');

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

    const quota = await app.checkGeminiQuota(user.id);
    if (!quota.allowed) {
      return reply.code(429).send({ error: 'quota_exceeded', message: 'Limite de análises atingido', retryAfter: quota.retryAfter });
    }

    const analysis = await analyzeYearly(user.id, year, token);
    logGeminiUsage(user.id, 'analyze_yearly');

    return { success: true, analysis };
  } catch (error: any) {
    return reply.code(500).send({ error: error.message });
  }
});

// Insights automáticos
app.post('/analyze/insights', async (request, reply) => {
  try {
    const { user, token } = await getUserFromToken(request);

    const quota = await app.checkGeminiQuota(user.id);
    if (!quota.allowed) {
      return reply.code(429).send({ error: 'quota_exceeded', message: 'Limite de análises atingido', retryAfter: quota.retryAfter });
    }

    const insights = await generateAutoInsights(user.id, token);
    logGeminiUsage(user.id, 'analyze_insights');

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

// Start recurring transaction cron (runs daily at 00:00 BRT)
startRecurringCron();

try {
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
  // Process any recurrences missed while server was offline
  processBacklogRecurrences().catch(err =>
    console.error('[Startup] Erro ao processar backlog de recorrências:', err)
  );
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
