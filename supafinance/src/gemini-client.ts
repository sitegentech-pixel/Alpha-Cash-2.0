import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold, GenerativeModel } from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error('GEMINI_API_KEY não configurada');

const genAI = new GoogleGenerativeAI(apiKey);

// ========================
// Model Configuration
// ========================

const MODEL_CHAIN = [
    'gemini-flash-latest',      // Primary — alias estável, funcionando consistentemente
    'gemini-2.5-flash',         // Fallback — modelo mais novo, rápido
    'gemini-2.0-flash',         // Último recurso
];

const SAFETY_SETTINGS = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

// ========================
// Types
// ========================

export interface GeminiResponse {
    text: string;
    tokensUsed: number;
    modelUsed: string;
    fromCache: boolean;
    functionCalls?: any[];
    candidateContent?: any;
}

export interface GeminiOptions {
    temperature?: number;
    maxOutputTokens?: number;
    timeoutMs?: number;
    maxRetries?: number;
    jsonMode?: boolean;
    tools?: any[];
    systemInstruction?: string;
}

const DEFAULT_OPTIONS: Required<Omit<GeminiOptions, 'tools' | 'systemInstruction'>> = {
    temperature: 0.7,
    maxOutputTokens: 4096,
    timeoutMs: 15000,
    maxRetries: 2,
    jsonMode: false,
};

// ========================
// GeminiClient
// ========================

export class GeminiClient {
    private static instance: GeminiClient;

    static getInstance(): GeminiClient {
        if (!GeminiClient.instance) {
            GeminiClient.instance = new GeminiClient();
        }
        return GeminiClient.instance;
    }

    /**
     * Generate text with automatic model fallback + exponential backoff retry.
     * Tries each model in MODEL_CHAIN. On 404/429/RESOURCE_EXHAUSTED, falls to next model.
     */
    async generate(prompt: string | any[], opts?: GeminiOptions): Promise<GeminiResponse> {
        const options = { ...DEFAULT_OPTIONS, ...opts };
        let lastError: any;

        for (const modelName of MODEL_CHAIN) {
            try {
                const result = await this.callWithRetry(prompt, modelName, options);
                return { ...result, modelUsed: modelName, fromCache: false };
            } catch (error: any) {
                console.warn(`❌ ${modelName} failed:`, error.message?.substring(0, 120));
                lastError = error;

                if (this.isRecoverableError(error)) continue; // Try next model
                throw error; // Non-recoverable → fail fast
            }
        }

        throw lastError || new Error('Todos os modelos falharam');
    }

    /**
     * Generate and parse JSON response. Handles markdown-wrapped JSON from LLMs.
     */
    async generateJSON<T = any>(prompt: string, opts?: GeminiOptions): Promise<{ data: T } & GeminiResponse> {
        const jsonPrompt = prompt + '\n\nIMPORTANTE: Responda APENAS com JSON válido. Sem texto antes ou depois. Sem markdown wrapping.';
        const response = await this.generate(jsonPrompt, { ...opts, jsonMode: true });
        const data = this.parseJSON<T>(response.text);
        return { ...response, data };
    }

    // ========================
    // Internal: Retry with Exponential Backoff
    // ========================

    private async callWithRetry(prompt: string | any[], modelName: string, options: any): Promise<{ text: string; tokensUsed: number; functionCalls?: any[]; candidateContent?: any }> {
        const model = this.createModel(modelName, options);

        for (let attempt = 0; attempt < options.maxRetries; attempt++) {
            try {
                const result = await this.callWithTimeout(model, prompt, options.timeoutMs);
                return result;
            } catch (error: any) {
                const isRetryable = this.isRecoverableError(error) || error instanceof SyntaxError;

                if (!isRetryable || attempt === options.maxRetries - 1) throw error;

                // Exponential backoff: 2s → 4s → 8s
                const delay = Math.min(2000 * Math.pow(2, attempt), 10000);
                const retryAfter = this.extractRetryAfter(error);
                const waitMs = retryAfter ? Math.min(retryAfter * 1000, 30000) : delay;

                console.log(`⏳ Retry ${attempt + 1}/${options.maxRetries} for ${modelName} in ${waitMs}ms...`);
                await this.sleep(waitMs);
            }
        }

        throw new Error(`Max retries (${options.maxRetries}) exceeded for ${modelName}`);
    }

    // ========================
    // Internal: Timeout wrapper
    // ========================

    private async callWithTimeout(model: any, prompt: string | any[], timeoutMs: number): Promise<{ text: string; tokensUsed: number; functionCalls?: any[]; candidateContent?: any }> {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const requestPayload = Array.isArray(prompt) ? { contents: prompt } : prompt;
            const result = await model.generateContent(requestPayload);
            clearTimeout(timer);

            const response = result.response;

            if (response.promptFeedback?.blockReason) {
                throw new Error(`Bloqueado: ${response.promptFeedback.blockReason}`);
            }

            const candidate = response.candidates?.[0];
            if (!candidate) throw new Error('Nenhuma resposta gerada pelo modelo');
            if (candidate.finishReason === 'SAFETY') throw new Error('Conteúdo bloqueado por filtro de segurança');

            let text = '';
            try {
                text = response.text();
            } catch (e) {
                // Ignore empty text, it might just be a function call
            }

            return {
                text,
                tokensUsed: response.usageMetadata?.totalTokenCount || 0,
                functionCalls: typeof response.functionCalls === 'function' ? response.functionCalls() : response.functionCalls,
                candidateContent: candidate.content
            };
        } catch (error: any) {
            clearTimeout(timer);
            if (error.name === 'AbortError') {
                throw new Error(`Timeout: modelo não respondeu em ${timeoutMs / 1000}s`);
            }
            throw error;
        }
    }

    // ========================
    // Internal: Model factory
    // ========================

    private createModel(modelName: string, options: any): GenerativeModel {
        const config: any = {
            model: modelName,
            safetySettings: SAFETY_SETTINGS,
            generationConfig: {
                temperature: options.temperature,
                maxOutputTokens: options.maxOutputTokens,
                ...(options.jsonMode ? { responseMimeType: 'application/json' } : {})
            }
        };

        if (options.systemInstruction) {
            config.systemInstruction = options.systemInstruction;
        }

        if (options.tools) {
            config.tools = options.tools;
        }

        return genAI.getGenerativeModel(config);
    }

    // ========================
    // Internal: Error classification
    // ========================

    private isRecoverableError(error: any): boolean {
        const msg = error.message || '';
        return (
            error.status === 404 ||
            error.status === 429 ||
            error.status === 503 ||
            msg.includes('404') ||
            msg.includes('429') ||
            msg.includes('not found') ||
            msg.includes('quota') ||
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('is not supported')
        );
    }

    private extractRetryAfter(error: any): number | null {
        const match = error.message?.match(/retry in ([\d.]+)s/);
        return match ? parseFloat(match[1]) : null;
    }

    // ========================
    // JSON Parsing (robust)
    // ========================

    private parseJSON<T>(text: string): T {
        // Step 1: Try direct parse
        try { return JSON.parse(text); } catch { /* continue */ }

        // Step 2: Strip markdown code fences
        let cleaned = text
            .replace(/```json\s*/gi, '')
            .replace(/```\s*/g, '')
            .trim();

        // Step 3: Extract JSON object/array
        const jsonMatch = cleaned.match(/[\[{][\s\S]*[\]}]/);
        if (jsonMatch) {
            try { return JSON.parse(jsonMatch[0]); } catch { /* continue */ }
        }

        // Step 4: Bracket extraction fallback
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            try { return JSON.parse(cleaned.substring(firstBrace, lastBrace + 1)); } catch { /* continue */ }
        }

        throw new SyntaxError(`Failed to parse JSON from Gemini response: ${text.substring(0, 200)}`);
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// ========================
// Transaction Preprocessing (Token Optimization)
// ========================

interface RawTransaction {
    date: string;
    type: string;
    amount: string | number;
    description: string;
    category?: string;
    is_internal_transfer?: boolean;
    [key: string]: any;
}

export interface PreprocessedData {
    summary: {
        totalRevenue: number;
        totalExpenses: number;
        balance: number;
        transactionCount: number;
        period: string;
    };
    byCategory: Record<string, { total: number; count: number; avg: number }>;
    topExpenses: Array<{ description: string; amount: number; date: string }>;
    anomalies: Array<{ description: string; amount: number; date: string; deviation: number }>;
    monthlyTrend?: Array<{ month: string; revenue: number; expenses: number }>;
}

/**
 * Preprocesses raw transactions into an optimized summary for Gemini prompts.
 * Reduces token consumption by ~10x compared to sending raw transaction arrays.
 */
export function preprocessTransactions(transactions: RawTransaction[], period: string): PreprocessedData {
    const active = transactions.filter(t => !t.is_internal_transfer);

    const revenue = active
        .filter(t => t.type === 'CREDIT')
        .reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);

    const expenses = active
        .filter(t => t.type === 'DEBIT')
        .reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);

    // Category aggregation
    const categoryMap: Record<string, { total: number; count: number }> = {};
    active.filter(t => t.type === 'DEBIT').forEach(t => {
        const cat = t.category || estimateCategory(t.description);
        if (!categoryMap[cat]) categoryMap[cat] = { total: 0, count: 0 };
        categoryMap[cat].total += Math.abs(Number(t.amount));
        categoryMap[cat].count++;
    });

    const byCategory: Record<string, { total: number; count: number; avg: number }> = {};
    for (const [cat, data] of Object.entries(categoryMap)) {
        byCategory[cat] = { total: data.total, count: data.count, avg: data.total / data.count };
    }

    // Top 10 expenses
    const topExpenses = active
        .filter(t => t.type === 'DEBIT')
        .sort((a, b) => Math.abs(Number(b.amount)) - Math.abs(Number(a.amount)))
        .slice(0, 10)
        .map(t => ({ description: t.description.substring(0, 50), amount: Math.abs(Number(t.amount)), date: t.date }));

    // Anomaly detection (2σ)
    const amounts = active.map(t => Math.abs(Number(t.amount)));
    const mean = amounts.length > 0 ? amounts.reduce((s, a) => s + a, 0) / amounts.length : 0;
    const stdDev = amounts.length > 0
        ? Math.sqrt(amounts.reduce((s, a) => s + Math.pow(a - mean, 2), 0) / amounts.length)
        : 0;

    const anomalies = active
        .filter(t => Math.abs(Number(t.amount)) > mean + 2 * stdDev)
        .slice(0, 5)
        .map(t => ({
            description: t.description.substring(0, 50),
            amount: Math.abs(Number(t.amount)),
            date: t.date,
            deviation: Math.abs(Number(t.amount)) / (mean || 1)
        }));

    // Monthly trend (for multi-month scopes)
    const monthlyMap: Record<string, { revenue: number; expenses: number }> = {};
    active.forEach(t => {
        const month = t.date.substring(0, 7);
        if (!monthlyMap[month]) monthlyMap[month] = { revenue: 0, expenses: 0 };
        const amount = Math.abs(Number(t.amount));
        if (t.type === 'CREDIT') monthlyMap[month].revenue += amount;
        else monthlyMap[month].expenses += amount;
    });

    const monthlyTrend = Object.entries(monthlyMap)
        .map(([month, data]) => ({ month, ...data }))
        .sort((a, b) => a.month.localeCompare(b.month));

    return {
        summary: { totalRevenue: revenue, totalExpenses: expenses, balance: revenue - expenses, transactionCount: active.length, period },
        byCategory,
        topExpenses,
        anomalies,
        monthlyTrend: monthlyTrend.length > 1 ? monthlyTrend : undefined
    };
}

// Basic category estimator
export function estimateCategory(description: string): string {
    const desc = description.toLowerCase();
    const RULES: [string[], string][] = [
        [['uber', '99', 'taxi', 'cabify'], 'Transporte'],
        [['ifood', 'rappi', 'delivery', 'zé delivery'], 'Delivery'],
        [['netflix', 'spotify', 'prime', 'disney', 'hbo', 'youtube'], 'Assinaturas'],
        [['posto', 'gasolina', 'shell', 'ipiranga'], 'Combustível'],
        [['mercado', 'supermercado', 'atacadao', 'carrefour'], 'Mercado'],
        [['farmacia', 'drogaria', 'hospital', 'medic'], 'Saúde'],
        [['energia', 'agua', 'energisa', 'saneamento', 'cemig'], 'Contas'],
        [['internet', 'vivo', 'claro', 'tim', 'oi'], 'Telecom'],
        [['aluguel', 'condominio', 'iptu'], 'Moradia'],
    ];
    for (const [keywords, category] of RULES) {
        if (keywords.some(k => desc.includes(k))) return category;
    }
    return 'Outros';
}

// Singleton export for easy consumption
export const geminiClient = GeminiClient.getInstance();
