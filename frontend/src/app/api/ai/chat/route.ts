import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';
import { geminiClient } from '@/lib/gemini-client';
import { buildDynamicPrompt, PromptConfig } from '@/lib/api-logic/prompt-builder';
import { buildLearningsContext, recordResponseLengthPreference } from '@/lib/api-logic/ai-learning-service';
import { getAllTransactions, getTransactionsByPeriod, getTopExpenses, getMonthlySummary, getExpensePrediction } from '@/lib/api-logic/ai-data-functions';
import { FunctionDeclaration, SchemaType } from '@google/generative-ai';

const AI_TOOLS: FunctionDeclaration[] = [
    {
        name: 'get_all_transactions',
        description: 'Busca TODAS as transações do histórico completo do usuário. Use quando usuário pedir análise sem especificar período, como "maiores gastos", "analise minha situação", "todo o histórico"',
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                include_summary: { type: SchemaType.BOOLEAN, description: 'Se deve incluir resumo agregado por mês e categoria' }
            }
        }
    },
    {
        name: 'get_transactions_by_period',
        description: 'Busca transações de um período específico (mês, ano, range de datas). Use quando usuário especificar período como "janeiro", "2025", "últimos 3 meses"',
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                start_date: { type: SchemaType.STRING, description: 'Data inicial no formato YYYY-MM-DD' },
                end_date: { type: SchemaType.STRING, description: 'Data final no formato YYYY-MM-DD' },
                group_by: { type: SchemaType.STRING, format: 'enum', enum: ['month', 'category', 'beneficiary'], description: 'Como agrupar os resultados' }
            },
            required: ['start_date', 'end_date']
        }
    },
    {
        name: 'get_top_expenses',
        description: 'Busca maiores gastos do histórico. Use quando usuário perguntar "maiores gastos", "onde gastei mais", "top despesas"',
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                limit: { type: SchemaType.INTEGER, description: 'Quantos resultados retornar (padrão: 10)' },
                period: { type: SchemaType.STRING, description: 'Período específico (opcional). Ex: "2025-01" para janeiro/2025' }
            }
        }
    },
    {
        name: 'get_monthly_summary',
        description: 'Busca resumo mensal agregado (receitas, despesas, saldo por mês). Use quando usuário perguntar "quais meses gastei mais", "comparar meses", "análise mensal"',
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                year: { type: SchemaType.INTEGER, description: 'Ano específico (opcional). Se não informado, busca todos os anos' }
            }
        }
    },
    {
        name: 'get_expense_prediction',
        description: 'Prevê os gastos do próximo mês usando média móvel ponderada e sazonalidade. Use quando usuário perguntar "quanto vou gastar", "previsão", "próximo mês"',
        parameters: {
            type: SchemaType.OBJECT,
            properties: {}
        }
    }
];

export async function POST(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { message, conversationId, personality, scope = 'none', month, year } = await req.json();
        const userId = auth.userId;

        if (!conversationId) {
            return NextResponse.json({ error: 'Conversation ID missing' }, { status: 400 });
        }

        console.log(`[Chat] ID: ${conversationId} | Persona: ${personality} | Scope: ${scope}`);

        // 1. Carregar histórico da conversa
        const { data: historyData } = await supabaseAdmin
            .from('ai_conversations')
            .select('user_message, ai_response')
            .eq('conversation_id', conversationId)
            .eq('user_id', userId)
            .not('user_message', 'eq', '')
            .order('created_at', { ascending: true })
            .limit(15);

        const history = historyData || [];

        // 2. Buscar perfil do usuário
        const { data: profile } = await supabaseAdmin
            .from('user_profiles')
            .select('*')
            .eq('user_id', userId)
            .single();

        // 3. Configurar personalidade e system instruction
        const fallbackPersonality = profile?.chat_config?.personality || 'pure';
        const personalityKey = personality || fallbackPersonality;
        const userNameIntro = profile?.full_name || 'Usuário';
        const capabilities = profile?.chat_config?.capabilities || [];

        const learningsContext = await buildLearningsContext(userId);

        const sysConfig: PromptConfig = {
            personality: personalityKey,
            capabilities,
            period: null,
            userData: `- **Nome**: ${userNameIntro}\n`,
            learningsContext,
        };

        const systemInstruction = buildDynamicPrompt(sysConfig);

        // 4. Montar array de mensagens para o Gemini
        let contents: any[] = history
            .filter((h: any) => h.user_message && h.ai_response)
            .flatMap((h: any) => [
                { role: 'user', parts: [{ text: h.user_message }] },
                { role: 'model', parts: [{ text: h.ai_response }] }
            ]);

        contents.push({ role: 'user', parts: [{ text: message }] });

        // 5. Loop de function calling com o Gemini
        let tokensUsedTotal = 0;
        let finalResponseText = '';
        let loopCount = 0;

        while (loopCount < 5) {
            const analysis = await geminiClient.generate(contents, {
                temperature: 0.7,
                maxOutputTokens: 2048,
                timeoutMs: 30000,
                systemInstruction,
                tools: [{ functionDeclarations: AI_TOOLS }]
            });

            tokensUsedTotal += analysis.tokensUsed;

            if (analysis.functionCalls && analysis.functionCalls.length > 0) {
                const functionCall = analysis.functionCalls[0];
                console.log('🔧 IA chamou função:', functionCall.name, functionCall.args);

                let functionResponse: any;
                try {
                    switch (functionCall.name) {
                        case 'get_all_transactions':
                            functionResponse = await getAllTransactions(userId);
                            break;
                        case 'get_transactions_by_period':
                            functionResponse = await getTransactionsByPeriod(userId, functionCall.args.start_date, functionCall.args.end_date, functionCall.args.group_by);
                            break;
                        case 'get_top_expenses':
                            functionResponse = await getTopExpenses(userId, functionCall.args.limit || 10, functionCall.args.period);
                            break;
                        case 'get_monthly_summary':
                            functionResponse = await getMonthlySummary(userId, functionCall.args.year);
                            break;
                        case 'get_expense_prediction':
                            functionResponse = await getExpensePrediction(userId);
                            break;
                        default:
                            functionResponse = { error: 'Função desconhecida' };
                    }
                } catch (e: any) {
                    functionResponse = { error: e.message };
                }

                console.log('✅ Função executada, dados retornados');

                if (analysis.candidateContent) {
                    contents.push(analysis.candidateContent);
                } else {
                    contents.push({ role: 'model', parts: [{ functionCall }] });
                }

                contents.push({
                    role: 'function',
                    parts: [{
                        functionResponse: {
                            name: functionCall.name,
                            response: functionResponse
                        }
                    }]
                });

                loopCount++;
            } else {
                finalResponseText = analysis.text;
                break;
            }
        }

        // 6. Processar resposta para detecção de contexto de UI
        const parsedResponse = parseAIResponse(finalResponseText);

        // 7. Salvar na conversa
        await supabaseAdmin
            .from('ai_conversations')
            .insert({
                conversation_id: conversationId,
                user_id: userId,
                user_message: message,
                ai_response: parsedResponse.question,
                needs_context: parsedResponse.needsContext,
                context_type: parsedResponse.contextType,
                context_data: parsedResponse.contextData,
                personality: personalityKey,
                scope,
                tokens_used: tokensUsedTotal,
                created_at: new Date().toISOString()
            });

        // 8. Registrar preferência de comprimento (fire-and-forget)
        recordResponseLengthPreference(userId, finalResponseText).catch(() => { });

        return NextResponse.json({
            response: parsedResponse.question,
            needsContext: parsedResponse.needsContext,
            contextType: parsedResponse.contextType,
            contextData: parsedResponse.contextData,
            personality: personalityKey,
            tokensUsed: tokensUsedTotal,
            modelUsed: 'gemini-flash-latest'
        });
    } catch (error: any) {
        console.error('AI Chat Error:', error);
        return NextResponse.json({ error: 'Falha na análise', details: error.message }, { status: 500 });
    }
}

// ========================
// Helpers de parsing de resposta
// ========================

interface AIQuestion {
    question: string;
    needsContext: boolean;
    contextType?: 'transactions' | 'categories' | 'trends';
    contextData?: any;
}

function parseAIResponse(aiResponse: string): AIQuestion {
    const response: AIQuestion = {
        question: aiResponse,
        needsContext: false
    };

    if (aiResponse.includes('[SHOW_CONTEXT]')) {
        response.needsContext = true;
        response.question = aiResponse.replace(/\[SHOW_CONTEXT\]/g, '').trim();
        response.contextType = detectContextType(response.question);
    }

    return response;
}

function detectContextType(question: string): 'transactions' | 'categories' | 'trends' {
    if (/pix|transferência|pagamento|compra/i.test(question)) return 'transactions';
    if (/categoria|tipo de gasto/i.test(question)) return 'categories';
    return 'trends';
}
