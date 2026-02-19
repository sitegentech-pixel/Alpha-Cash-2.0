import { NextRequest, NextResponse } from 'next/server';
import { parseNubankCSV } from '@/lib/api-logic/parse-nubank';
import { parsePicPayPDF } from '@/lib/api-logic/parse-picpay';
import { supabase, createAuthClient } from '@/lib/api-logic/supabase-admin';

// Force Node.js runtime for pdf-parse compatibility
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const file = formData.get('file') as File;

        if (!file) {
            return NextResponse.json({ error: 'Nenhum arquivo enviado' }, { status: 400 });
        }

        const filename = file.name.toLowerCase();
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // Parse transactions based on file type
        let transactions;
        let detectedBank: string;

        if (filename.endsWith('.csv')) {
            const content = buffer.toString('utf-8');
            transactions = parseNubankCSV(content);
            detectedBank = 'Nubank';
        } else if (filename.endsWith('.pdf')) {
            transactions = await parsePicPayPDF(buffer);
            detectedBank = 'PicPay';
        } else {
            return NextResponse.json({
                error: 'Formato não suportado. Use CSV (Nubank) ou PDF (PicPay)'
            }, { status: 400 });
        }

        // Get user authentication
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

            // Verifica se existe pelo menos uma conta no sistema
            const { data: existingAccounts } = await supabase
                .from('accounts')
                .select('user_id')
                .limit(1);

            if (existingAccounts && existingAccounts.length > 0) {
                // Usa o primeiro usuário existente
                userId = existingAccounts[0].user_id;
            } else {
                // Banco vazio: usa ID padrão para desenvolvimento
                // (As contas serão criadas automaticamente ao importar arquivos)
                userId = DEFAULT_USER_ID;
                console.log('🔧 [DEV MODE] Usando usuário padrão:', userId);
            }
        }

        const userSupabase = token ? createAuthClient(token) : supabase;

        // Find or create account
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

        // Prepare bulk insert with all transactions
        const transactionsToInsert = transactions.map((t: any) => {
            const bank = t.bank || detectedBank.toLowerCase();
            const month = t.month || t.date.substring(0, 7);

            return {
                account_id: account!.id,
                user_id: userId,
                date: t.date,
                month,
                bank,
                description: t.description,
                amount: t.amount,
                type: t.type,
                counterparty_name: t.counterparty_name,
                counterparty_document: t.counterparty_document,
                counterparty_bank: t.counterparty_bank,
                external_id: t.external_id,
            };
        });

        // BULK INSERT with duplicate handling
        const { data: inserted, error: insertError } = await userSupabase
            .from('transactions')
            .upsert(transactionsToInsert, {
                onConflict: 'external_id',
                ignoreDuplicates: true
            })
            .select();

        if (insertError) {
            console.error('Erro no bulk insert:', insertError);
            throw new Error(`Erro ao salvar transações: ${insertError.message}`);
        }

        const insertedCount = inserted?.length || 0;
        const duplicateCount = transactions.length - insertedCount;

        // Invalidate AI cache after import (ensures fresh analysis)
        if (insertedCount > 0) {
            try {
                await userSupabase.from('ai_cache').delete().neq('id', '00000000-0000-0000-0000-000000000000');
            } catch {
                // Silent fail — cache will naturally expire in 1 day
            }
        }

        return NextResponse.json({
            success: true,
            account: detectedBank,
            total: transactions.length,
            inserted: insertedCount,
            duplicates: duplicateCount,
            message: `${insertedCount} transações importadas${duplicateCount > 0 ? `, ${duplicateCount} duplicadas ignoradas` : ''}.`,
        });

    } catch (error: any) {
        console.error('Erro ao processar arquivo:', error);
        return NextResponse.json({
            error: 'Erro ao processar arquivo',
            details: error.message
        }, { status: 500 });
    }
}
