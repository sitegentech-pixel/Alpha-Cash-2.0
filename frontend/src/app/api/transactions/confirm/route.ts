import { NextRequest, NextResponse } from 'next/server';
import { supabase, createAuthClient } from '@/lib/api-logic/supabase-admin';

export async function POST(req: NextRequest) {
    try {
        const { account_name, transactions } = await req.json();

        if (!account_name || !transactions || transactions.length === 0) {
            return NextResponse.json({ error: 'account_name e transactions são obrigatórios' }, { status: 400 });
        }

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
            if (process.env.NODE_ENV === 'production') {
                return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
            }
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
        }

        const userSupabase = token ? createAuthClient(token) : supabase;

        // Criar ou encontrar conta
        let { data: account } = await userSupabase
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

            if (createError) throw new Error(`Erro ao criar conta: ${createError.message}`);
            account = newAccount;
        }

        const transactionsToInsert = transactions.map((t: any) => ({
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

        const { data: inserted, error: insertError } = await userSupabase
            .from('transactions')
            .upsert(transactionsToInsert, {
                onConflict: 'external_id',
                ignoreDuplicates: true
            })
            .select();

        if (insertError) throw new Error(`Erro ao inserir transações: ${insertError.message}`);

        return NextResponse.json({
            success: true,
            account: account.name,
            inserted: inserted?.length || 0,
            total: transactions.length,
        });

    } catch (error: any) {
        console.error('Erro ao salvar transações:', error);
        return NextResponse.json({ error: 'Erro ao salvar transações', details: error.message }, { status: 500 });
    }
}
