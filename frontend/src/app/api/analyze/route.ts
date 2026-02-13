import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/api-logic/supabase-admin';
import { generateFinancialAdvice } from '@/lib/api-logic/gemini-advisor';
import { analyzeMonthly, analyzeYearly, generateAutoInsights } from '@/lib/api-logic/gemini-analyzer';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { type, month, year } = body;

        const authHeader = req.headers.get('authorization');
        let userId: string;
        let token: string | undefined;

        if (authHeader) {
            token = authHeader.replace('Bearer ', '');
            const { data: { user }, error: authError } = await supabase.auth.getUser(token);
            if (authError || !user) {
                return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
            }
            userId = user.id;
        } else {
            // Modo de desenvolvimento: usa ou cria usuário padrão
            const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

            const { data: existingAccounts } = await supabase
                .from('accounts')
                .select('user_id')
                .limit(1);

            if (existingAccounts && existingAccounts.length > 0) {
                userId = existingAccounts[0].user_id;
            } else {
                userId = DEFAULT_USER_ID;
            }
            token = '';
        }

        let result;

        switch (type) {
            case 'monthly':
                result = await analyzeMonthly(userId, year, month, token || '');
                break;
            case 'yearly':
                result = await analyzeYearly(userId, year, token || '');
                break;
            case 'insights':
                result = await generateAutoInsights(userId, token || '');
                break;
            case 'advice':
            default:
                // Se não houver tipo, assume o advice padrão (Markdown)
                result = await generateFinancialAdvice(userId, year, month, token || '');
                break;
        }

        return NextResponse.json({ success: true, result });

    } catch (error: any) {
        console.error('Erro na análise:', error);
        return NextResponse.json({ error: 'Erro na análise', details: error.message }, { status: 500 });
    }
}
