import { NextRequest, NextResponse } from 'next/server';
import { supabase, createAuthClient } from '@/lib/api-logic/supabase-admin';
import redis from '@/lib/redis';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { previewId } = body;
        
        if (!previewId) {
            return NextResponse.json({ error: 'ID de preview não fornecido.' }, { status: 400 });
        }

        const rawData = await redis.get(`import:preview:${previewId}`);
        if (!rawData) {
            return NextResponse.json({ error: 'Sessão de importação expirou. Tente enviar o arquivo novamente.' }, { status: 400 });
        }

        const { transactions, detectedBank } = JSON.parse(rawData);

        // ── Autenticação ──────────────────────────────────────────────────────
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
            const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';
            const { data: existingAccounts } = await supabase
                .from('accounts')
                .select('user_id')
                .limit(1);

            userId = existingAccounts && existingAccounts.length > 0
                ? existingAccounts[0].user_id
                : DEFAULT_USER_ID;
        }

        const userSupabase = token ? createAuthClient(token) : supabase;

        // ── Conta ─────────────────────────────────────────────────────────────
        let { data: account } = await userSupabase
            .from('accounts')
            .select('*')
            .eq('user_id', userId)
            .eq('name', detectedBank)
            .single();

        if (!account) {
            const { data: newAccount, error: createError } = await userSupabase
                .from('accounts')
                .insert({ user_id: userId, name: detectedBank })
                .select()
                .single();

            if (createError) throw new Error(`Erro ao criar conta: ${createError.message}`);
            account = newAccount;
        }

        // ── Inserção em bulk ──────────────────────────────────────────────────
        const transactionsToInsert = transactions.map((t: any) => ({
            account_id:             account!.id,
            user_id:                userId,
            date:                   t.date,
            month:                  t.month || t.date.substring(0, 7),
            bank:                   t.bank || detectedBank,
            description:            t.description,
            amount:                 t.amount,
            type:                   t.type,
            counterparty_name:      t.counterparty_name,
            counterparty_document:  t.counterparty_document,
            counterparty_bank:      t.counterparty_bank,
            category:               t.category,
            is_internal_transfer:   t.is_internal_transfer,
            external_id:            `${account!.id}_${t.external_id || `${t.date}-${t.description}-${t.amount}`}`,
        }));

        const { data: inserted, error: insertError } = await userSupabase
            .from('transactions')
            .upsert(transactionsToInsert, {
                onConflict: 'external_id',
                ignoreDuplicates: true,
            })
            .select();

        if (insertError) {
            console.error('[import:confirm] Erro no bulk insert:', insertError);
            throw new Error(`Erro ao salvar transações: ${insertError.message}`);
        }

        const insertedCount  = inserted?.length || 0;
        const duplicateCount = transactions.length - insertedCount;

        if (insertedCount > 0) {
            try {
                await userSupabase
                    .from('ai_cache')
                    .delete()
                    .neq('id', '00000000-0000-0000-0000-000000000000');
            } catch {
                // Cache expira naturalmente — falha silenciosa aceitável
            }
        }

        // Remove from redis
        await redis.del(`import:preview:${previewId}`);

        return NextResponse.json({
            success:    true,
            bank:       detectedBank,
            account:    detectedBank,
            total:      transactions.length,
            inserted:   insertedCount,
            duplicates: duplicateCount,
            message:    `${insertedCount} transações importadas${duplicateCount > 0 ? `, ${duplicateCount} duplicadas ignoradas` : ''}.`,
        });

    } catch (error: any) {
        console.error('[import:confirm] Erro inesperado:', error);
        return NextResponse.json({
            error: 'Erro ao confirmar importação',
            details: error.message,
        }, { status: 500 });
    }
}
