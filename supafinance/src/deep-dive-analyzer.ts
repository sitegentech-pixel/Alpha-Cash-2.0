import { supabaseAdmin as supabase } from './supabase';
import crypto from 'crypto';

export interface DeepDiveQuestion {
    question_id?: string;
    id?: string;
    question_hash?: string;
    question_text?: string;
    question?: string;
    question_type?: string;
    contextType?: string;
    needsContext?: boolean;
    confidence?: number;
    priority?: string;
    context_data?: {
        transactions: any[];
        summary: any;
    };
    contextData?: {
        transactions: any[];
        summary: any;
    };
    metadata?: any;
}

/**
 * CONFIGURAÇÃO DE COTA
 */
export const QUOTA_CONFIG = {
    // Cota SEMANAL (padrão: 15 perguntas por semana)
    WEEKLY_LIMIT: 15,

    // Cota DIÁRIA (padrão: 5 perguntas por dia)
    DAILY_LIMIT: 5,

    // Quantidade de perguntas por sessão (aleatório entre MIN e MAX)
    PER_SESSION: {
        MIN: 3,
        MAX: 5
    },

    // Modo de cota: 'daily' ou 'weekly'
    MODE: 'weekly' as 'daily' | 'weekly'
};

/**
 * Gera perguntas Deep Dive respeitando cota e histórico
 */
export async function generateDeepDiveQuestions(
    userId: string
): Promise<DeepDiveQuestion[]> {

    console.log('🔍 Deep Dive - Iniciando análise profissional');

    try {
        // 1. Resetar cotas se necessário (diária e semanal)
        await resetQuotasIfNeeded();

        // 2. Verificar cota disponível (semanal OU diária)
        const quotaInfo = await getQuotaInfo(userId);

        if (!quotaInfo.canAsk) {
            console.log(`⚠️ Cota ${QUOTA_CONFIG.MODE === 'weekly' ? 'semanal' : 'diária'} esgotada`);
            console.log(`   Usado: ${quotaInfo.used}/${quotaInfo.limit}`);
            console.log(`   Próximo reset: ${quotaInfo.nextReset}`);
            return [];
        }

        console.log(`✅ Cota disponível: ${quotaInfo.available} perguntas`);

        // 3. Buscar transações (importadas E manuais dos últimos 90 dias)
        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

        const { data: rawTransactions, error } = await supabase
            .from('transactions')
            .select('id, date, description, amount, category, type, source, is_manual, is_internal_transfer, beneficiary, bank')
            .eq('user_id', userId)
            .is('deleted_at', null)
            .gte('date', ninetyDaysAgo.toISOString().split('T')[0])
            .order('date', { ascending: false })
            .limit(200);

        if (error) {
            console.error('❌ Erro ao buscar transações:', error);
            throw error;
        }

        // Normaliza source: fallback para is_manual caso migration ainda não tenha rodado
        const transactions = (rawTransactions || []).map(t => ({
            ...t,
            source: t.source ?? (t.is_manual ? 'manual' : 'import'),
        }));

        if (!transactions || transactions.length < 5) {
            console.log('⚠️ Dados insuficientes (< 5 transações)');
            return [];
        }

        console.log(`✅ ${transactions.length} transações carregadas (fonte: importadas + manuais)`);

        // 4. Buscar histórico de perguntas já feitas (últimos 90 dias)
        const askedQuestions = await getAskedQuestions(userId);

        console.log(`📋 ${askedQuestions.size} perguntas já feitas anteriormente`);

        // 5. Gerar perguntas candidatas (TODAS possíveis)
        const candidates = await generateCandidateQuestions(transactions, userId);

        console.log(`🎯 ${candidates.length} perguntas candidatas geradas`);

        // 6. Filtrar perguntas já feitas
        const newQuestions = filterAlreadyAsked(candidates, askedQuestions);

        console.log(`✨ ${newQuestions.length} perguntas novas após filtro`);

        if (newQuestions.length === 0) {
            console.log('✅ Todas perguntas já foram feitas!');
            return [];
        }

        // 7. Embaralhar e selecionar baseado na cota disponível
        const count = Math.min(
            quotaInfo.available,
            Math.floor(Math.random() * (QUOTA_CONFIG.PER_SESSION.MAX - QUOTA_CONFIG.PER_SESSION.MIN + 1))
            + QUOTA_CONFIG.PER_SESSION.MIN
        );

        const selectedQuestions = selectRandomQuestions(newQuestions, count);

        console.log(`🎲 ${selectedQuestions.length} perguntas selecionadas aleatoriamente`);

        // 8. NOTA: O histórico e a cota agora são atualizados SOMENTE quando
        // o usuário responde à pergunta no endpoint POST /ai/deep-dive/answer
        // para evitar esgotar a cota apenas por abrir/fechar o modal.

        return selectedQuestions;

    } catch (error: any) {
        console.error('❌ Erro no Deep Dive:', error);
        return [];
    }
}

/**
 * Reseta cotas se necessário (diária E semanal)
 */
async function resetQuotasIfNeeded(): Promise<void> {
    try {
        // Reset diário
        await supabase.rpc('reset_daily_quota');

        // Reset semanal (toda segunda-feira)
        const today = new Date().getDay(); // 0 = Domingo, 1 = Segunda
        if (today === 1) {
            await supabase.rpc('reset_weekly_quota');
        }
    } catch (error) {
        console.error('⚠️ Erro ao resetar cotas:', error);
    }
}

/**
 * Retorna informações sobre cota disponível
 */
export async function getQuotaInfo(userId: string): Promise<{
    canAsk: boolean;
    used: number;
    limit: number;
    available: number;
    nextReset: string;
}> {

    // Buscar ou criar quota do usuário
    let { data: quota, error } = await supabase
        .from('deep_dive_quota')
        .select('*')
        .eq('user_id', userId)
        .single();

    if (error || !quota) {
        // Criar quota inicial
        const { data: newQuota } = await supabase
            .from('deep_dive_quota')
            .insert({
                user_id: userId,
                questions_today: 0,
                questions_this_week: 0,
                last_reset_date: new Date().toISOString().split('T')[0],
                last_week_reset: new Date().toISOString().split('T')[0]
            })
            .select()
            .single();

        quota = newQuota || {
            questions_today: 0,
            questions_this_week: 0,
            last_reset_date: new Date().toISOString().split('T')[0],
            last_week_reset: new Date().toISOString().split('T')[0]
        };
    }

    // Determinar cota baseado no modo
    const used = QUOTA_CONFIG.MODE === 'weekly'
        ? (quota.questions_this_week || 0)
        : (quota.questions_today || 0);

    const limit = QUOTA_CONFIG.MODE === 'weekly'
        ? QUOTA_CONFIG.WEEKLY_LIMIT
        : QUOTA_CONFIG.DAILY_LIMIT;

    const available = Math.max(0, limit - used);

    // Calcular próximo reset
    let nextReset: string;
    if (QUOTA_CONFIG.MODE === 'weekly') {
        const today = new Date();
        const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
        const nextMonday = new Date(today);
        nextMonday.setDate(today.getDate() + daysUntilMonday);
        nextReset = nextMonday.toLocaleDateString('pt-BR');
    } else {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        nextReset = tomorrow.toLocaleDateString('pt-BR');
    }

    return {
        canAsk: available > 0,
        used,
        limit,
        available,
        nextReset
    };
}

/**
 * Busca perguntas já feitas nos últimos 90 dias
 */
async function getAskedQuestions(userId: string): Promise<Set<string>> {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const { data: asked } = await supabase
        .from('deep_dive_questions_asked')
        .select('question_hash')
        .eq('user_id', userId)
        .gte('asked_at', ninetyDaysAgo.toISOString());

    return new Set((asked || []).map(q => q.question_hash));
}

async function generateCandidateQuestions(
    transactions: any[],
    userId: string
): Promise<DeepDiveQuestion[]> {

    const candidates: DeepDiveQuestion[] = [];

    const analysisTypes = shuffleArray([
        'recurring_charges',
        'incomplete_pix',
        'specific_amounts',
        'high_expenses',
        'uncategorized',
    ]);

    for (const type of analysisTypes) {
        let questions: DeepDiveQuestion[] = [];

        switch (type) {
            case 'recurring_charges':
                questions = analyzeRecurringCharges(transactions);
                break;
            case 'incomplete_pix':
                questions = analyzeIncompletePix(transactions);
                break;
            case 'specific_amounts':
                questions = analyzeSpecificAmounts(transactions);
                break;
            case 'high_expenses':
                questions = analyzeHighExpenses(transactions);
                break;
            case 'uncategorized':
                questions = analyzeUncategorized(transactions);
                break;
        }

        candidates.push(...questions);
    }

    return candidates;
}

function filterAlreadyAsked(
    candidates: DeepDiveQuestion[],
    askedHashes: Set<string>
): DeepDiveQuestion[] {
    return candidates.filter(q => q.question_hash && !askedHashes.has(q.question_hash));
}

function selectRandomQuestions(
    questions: DeepDiveQuestion[],
    count: number
): DeepDiveQuestion[] {
    const shuffled = shuffleArray(questions);
    return shuffled.slice(0, count);
}

export async function saveQuestionsToHistory(
    userId: string,
    questions: DeepDiveQuestion[]
): Promise<void> {
    const records = questions.map(q => ({
        user_id: userId,
        question_hash: q.question_hash,
        question_type: q.question_type,
        question_text: q.question_text || q.question || '',
        transaction_ids: q.context_data?.transactions.map((t: any) => t.id) || [],
        asked_at: new Date().toISOString()
    }));

    if (records.length === 0) return;

    const { error } = await supabase
        .from('deep_dive_questions_asked')
        .insert(records);

    if (error) {
        console.error('❌ Erro ao salvar histórico:', error);
        throw error;
    } else {
        console.log(`✅ ${records.length} perguntas salvas no histórico`);
    }
}

export async function updateQuota(userId: string, count: number): Promise<void> {
    const { error } = await supabase.rpc('increment_quota', {
        p_user_id: userId,
        p_count: count
    });

    if (error) {
        const { data: quota } = await supabase
            .from('deep_dive_quota')
            .select('*')
            .eq('user_id', userId)
            .single();

        if (!quota) {
            await supabase
                .from('deep_dive_quota')
                .insert({
                    user_id: userId,
                    questions_today: count,
                    questions_this_week: count,
                    total_questions_asked: count,
                    last_reset_date: new Date().toISOString().split('T')[0],
                    last_week_reset: new Date().toISOString().split('T')[0]
                });
        } else {
            await supabase
                .from('deep_dive_quota')
                .update({
                    questions_today: (quota.questions_today || 0) + count,
                    questions_this_week: (quota.questions_this_week || 0) + count,
                    total_questions_asked: (quota.total_questions_asked || 0) + count
                })
                .eq('user_id', userId);
        }
    }
    console.log(`✅ Cota atualizada: +${count} perguntas`);
}

export function generateQuestionHash(
    questionType: string,
    transactionIds: string[]
): string {
    const content = `${questionType}:${transactionIds.sort().join(',')}`;
    return crypto.createHash('sha256').update(content).digest('hex');
}

function shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// ===================================
// ANÁLISES ESPECÍFICAS
// ===================================

function analyzeRecurringCharges(transactions: any[]): DeepDiveQuestion[] {
    const questions: DeepDiveQuestion[] = [];
    const recurring = detectRecurringCharges(transactions);
    const grouped = groupByNormalizedDescription(recurring);
    const groups = shuffleArray(Object.values(grouped)).slice(0, 3);

    groups.forEach((txns: any) => {
        if (txns.length < 2) return;
        const amount = Math.abs(txns[0].amount);
        const description = txns[0].description;
        const months = txns.map((t: any) => t.date.substring(0, 7));
        const transactionIds = txns.map((t: any) => t.id);

        const questionHash = generateQuestionHash('recurring_charge', transactionIds);

        questions.push({
            question_id: crypto.randomUUID(),
            question_hash: questionHash,
            question_text: `Identifiquei ${txns.length} cobranças de R$ ${amount.toFixed(2)} que se repetem. Descrição: "${description}". É uma assinatura ativa?`,
            question_type: 'recurring_charge',
            confidence: 0.9,
            priority: 'high',
            context_data: {
                transactions: txns.map((t: any) => ({
                    id: t.id,
                    date: t.date,
                    description: t.description,
                    amount: t.amount,
                    beneficiary: t.beneficiary?.display_name || t.beneficiary || null,
                    category: t.category || null,
                    source: t.source || "import"
                })),
                summary: {
                    total_amount: amount * txns.length,
                    count: txns.length,
                    months: months,
                    avg_amount: amount
                }
            },
            metadata: {
                analysis_type: 'recurring_charges',
                timestamp: new Date().toISOString()
            }
        });
    });

    return questions;
}

function analyzeIncompletePix(transactions: any[]): DeepDiveQuestion[] {
    const incomplete = detectIncompletePix(transactions);
    if (incomplete.length === 0) return [];

    const amountGroups: Record<string, any[]> = {};
    incomplete.forEach(t => {
        const amount = Math.abs(t.amount);
        let range = 'outros';
        if (amount < 50) range = 'até R$ 50';
        else if (amount < 200) range = 'R$ 50 a R$ 200';
        else if (amount < 1000) range = 'R$ 200 a R$ 1000';
        else range = 'acima de R$ 1000';

        if (!amountGroups[range]) amountGroups[range] = [];
        amountGroups[range].push(t);
    });

    const questions: DeepDiveQuestion[] = [];
    const groups = shuffleArray(Object.entries(amountGroups)).slice(0, 2);

    groups.forEach(([range, txns]: any) => {
        const sample = txns.slice(0, 5);
        const months = [...new Set(sample.map((t: any) => t.date.substring(0, 7)))];
        const transactionIds = sample.map((t: any) => t.id);

        const questionHash = generateQuestionHash('incomplete_pix', transactionIds);

        questions.push({
            question_id: crypto.randomUUID(),
            question_hash: questionHash,
            question_text: `Encontrei ${sample.length} transferências PIX sem identificação clara na faixa de ${range}. Para quem foram?`,
            question_type: 'incomplete_pix',
            confidence: 0.8,
            priority: 'medium',
            context_data: {
                transactions: sample.map((t: any) => ({
                    id: t.id,
                    date: t.date,
                    description: t.description,
                    amount: t.amount,
                    beneficiary: null,
                    category: t.category || null,
                    source: t.source || "import"
                })),
                summary: {
                    total_amount: sample.reduce((sum: number, t: any) => sum + Math.abs(t.amount), 0),
                    count: sample.length,
                    months: months,
                    avg_amount: null
                }
            },
            metadata: {
                analysis_type: 'incomplete_pix',
                timestamp: new Date().toISOString()
            }
        });
    });

    return questions;
}

function analyzeSpecificAmounts(transactions: any[]): DeepDiveQuestion[] {
    const amountGroups: Record<string, any[]> = {};
    transactions
        .filter(t => t.type === 'DEBIT' && !t.is_internal_transfer)
        .forEach(t => {
            const amount = Math.abs(t.amount).toFixed(2);
            if (!amountGroups[amount]) {
                amountGroups[amount] = [];
            }
            amountGroups[amount].push(t);
        });

    const specificAmountsArr: any[] = [];
    for (const [amountStr, txns] of Object.entries(amountGroups)) {
        if (txns.length >= 2) {
            const months = new Set(txns.map((t: any) => t.date.substring(0, 7)));
            if (months.size >= 2) {
                specificAmountsArr.push({
                    amount: parseFloat(amountStr),
                    transactions: txns,
                    months: Array.from(months)
                });
            }
        }
    }

    const specificAmounts = specificAmountsArr.sort((a, b) => b.transactions.length - a.transactions.length);
    const questions: DeepDiveQuestion[] = [];

    const selected = shuffleArray(specificAmounts).slice(0, 2);

    selected.forEach((data: any) => {
        const { amount, transactions: txns, months } = data;
        const sample = txns.slice(0, 5);
        const transactionIds = sample.map((t: any) => t.id);

        const questionHash = generateQuestionHash('specific_amount', transactionIds);

        questions.push({
            question_id: crypto.randomUUID(),
            question_hash: questionHash,
            question_text: `O valor de R$ ${amount.toFixed(2)} aparece ${txns.length} vezes em meses diferentes. São todas as cobranças para a mesma finalidade?`,
            question_type: 'specific_amount',
            confidence: 0.85,
            priority: 'medium',
            context_data: {
                transactions: sample.map((t: any) => ({
                    id: t.id,
                    date: t.date,
                    description: t.description,
                    amount: t.amount,
                    beneficiary: t.beneficiary?.display_name || t.beneficiary || null,
                    category: t.category || null,
                    source: t.source || "import"
                })),
                summary: {
                    total_amount: amount * txns.length,
                    count: txns.length,
                    months: months,
                    avg_amount: amount
                }
            },
            metadata: {
                analysis_type: 'specific_amounts',
                timestamp: new Date().toISOString()
            }
        });
    });

    return questions;
}

function analyzeHighExpenses(transactions: any[]): DeepDiveQuestion[] {
    const questions: DeepDiveQuestion[] = [];
    const debits = transactions.filter(t => t.type === 'DEBIT' && !t.is_internal_transfer);

    if (debits.length < 10) return [];

    const amounts = debits.map(t => Math.abs(t.amount));
    const avg = amounts.reduce((sum, a) => sum + a, 0) / amounts.length;
    const variance = amounts.reduce((sum, a) => sum + Math.pow(a - avg, 2), 0) / amounts.length;
    const stdDev = Math.sqrt(variance);

    const highExpenses = debits.filter(t => Math.abs(t.amount) > avg + (2 * stdDev));
    const selected = shuffleArray(highExpenses).slice(0, 2);

    selected.forEach((transaction: any) => {
        const month = transaction.date.substring(0, 7);
        const transactionIds = [transaction.id];

        const questionHash = generateQuestionHash('high_expense', transactionIds);

        questions.push({
            question_id: crypto.randomUUID(),
            question_hash: questionHash,
            question_text: `Detectei um gasto acima do normal de R$ ${Math.abs(transaction.amount).toFixed(2)} em ${formatDate(transaction.date)} - "${transaction.description}". Foi algo planejado ou um imprevisto?`,
            question_type: 'high_expense',
            confidence: 0.75,
            priority: 'low',
            context_data: {
                transactions: [{
                    id: transaction.id,
                    date: transaction.date,
                    description: transaction.description,
                    amount: transaction.amount,
                    beneficiary: transaction.beneficiary?.display_name || transaction.beneficiary || null,
                    category: transaction.category || null
                }],
                summary: {
                    total_amount: Math.abs(transaction.amount),
                    count: 1,
                    months: [month],
                    avg_amount: null
                }
            },
            metadata: {
                analysis_type: 'high_expenses',
                timestamp: new Date().toISOString()
            }
        });
    });

    return questions;
}

function analyzeUncategorized(transactions: any[]): DeepDiveQuestion[] {
    const uncategorized = transactions
        .filter(t =>
            t.type === 'DEBIT' &&
            !t.is_internal_transfer &&
            (!t.category || t.category === 'Outros')
        );

    if (uncategorized.length === 0) return [];

    const questions: DeepDiveQuestion[] = [];

    const sample = shuffleArray(uncategorized).slice(0, 5);
    const total = sample.reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const months = [...new Set(sample.map(t => t.date.substring(0, 7)))].filter(Boolean) as string[];

    const transactionIds = sample.map(t => t.id);
    const questionHash = generateQuestionHash('uncategorized', transactionIds);

    questions.push({
        question_id: crypto.randomUUID(),
        question_hash: questionHash,
        question_text: `Há transações sem categoria bem definida que somam R$ ${total.toFixed(2)}. Por exemplo: "${sample[0].description}". Qual seria a categoria adequada para esse tipo de gasto?`,
        question_type: 'uncategorized',
        confidence: 0.7,
        priority: 'low',
        context_data: {
            transactions: sample.map(t => ({
                id: t.id,
                date: t.date,
                description: t.description,
                amount: t.amount,
                beneficiary: t.beneficiary?.display_name || t.beneficiary || null,
                category: null,
                source: t.source || 'import'
            })),
            summary: {
                total_amount: total,
                count: sample.length,
                months: months,
                avg_amount: null
            }
        },
        metadata: {
            analysis_type: 'uncategorized',
            timestamp: new Date().toISOString()
        }
    });

    return questions;
}

// Helpers compartilhados

function detectRecurringCharges(transactions: any[]): any[] {
    const grouped = groupByNormalizedDescription(transactions);
    const recurring: any[] = [];

    for (const [desc, txns] of Object.entries(grouped)) {
        const debits = (txns as any[]).filter(t => t.type === 'DEBIT' && !t.is_internal_transfer);

        if (debits.length < 2) continue;

        const amounts = debits.map(t => Math.abs(t.amount));
        const avgAmount = amounts.reduce((sum, a) => sum + a, 0) / amounts.length;
        const isConsistent = amounts.every(a => Math.abs(a - avgAmount) / avgAmount < 0.1);

        if (!isConsistent) continue;

        const dates = debits.map(t => new Date(t.date)).sort((a, b) => a.getTime() - b.getTime());
        let isMonthly = true;

        for (let i = 1; i < dates.length; i++) {
            const diffDays = (dates[i].getTime() - dates[i - 1].getTime()) / (1000 * 60 * 60 * 24);
            if (diffDays < 23 || diffDays > 37) {
                isMonthly = false;
                break;
            }
        }

        if (isMonthly) {
            recurring.push(...debits);
        }
    }

    return recurring;
}

function detectIncompletePix(transactions: any[]): any[] {
    return transactions.filter(t => {
        if (!t.description) return false;

        const desc = t.description.toLowerCase();

        if (!desc.includes('pix')) return false;

        if (t.beneficiary?.display_name || (typeof t.beneficiary === 'string' && t.beneficiary.trim() !== '')) return false;

        const genericPatterns = [
            /^pix enviado$/i,
            /^pix recebido$/i,
            /^transferência pix$/i,
            /^pix \d{11}$/i,
            /^pix chave/i
        ];

        return genericPatterns.some(pattern => pattern.test(desc));
    });
}

function groupByNormalizedDescription(transactions: any[]) {
    const grouped: Record<string, any[]> = {};

    transactions.forEach(t => {
        if (!t.description) return;

        const normalized = t.description
            .toLowerCase()
            .replace(/\d+/g, '')
            .replace(/[^\w\s]/g, '')
            .replace(/\s+/g, ' ')
            .trim();

        if (!grouped[normalized]) {
            grouped[normalized] = [];
        }

        grouped[normalized].push(t);
    });

    return grouped;
}

function formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}
