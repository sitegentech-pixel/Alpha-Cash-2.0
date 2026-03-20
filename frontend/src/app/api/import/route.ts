import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import { parseNubankCSV } from '@/lib/api-logic/parse-nubank';
import { parsePicPayPDF } from '@/lib/api-logic/parse-picpay';
import { parseInterCSV } from '@/lib/api-logic/parse-inter';
import { parsePluxeePDF } from '@/lib/api-logic/parse-pluxee';
import { parseBBPDF } from '@/lib/api-logic/parse-bb';
import { parseCaixaPDF } from '@/lib/api-logic/parse-caixa';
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

        if (filename.includes('nubank') || (filename.endsWith('.csv') && !filename.includes('inter') && !filename.includes('extrato'))) {
            const content = buffer.toString('utf-8');
            transactions = parseNubankCSV(content);
            detectedBank = 'nubank';
        } else if (filename.endsWith('.csv') && (filename.includes('inter') || filename.includes('extrato-'))) {
            const content = buffer.toString('utf-8');
            transactions = parseInterCSV(content);
            detectedBank = 'inter';
        } else if (filename.endsWith('.pdf')) {
            try {
                if (filename.includes('pluxee') || filename.includes('multibeneficio')) {
                    transactions = await parsePluxeePDF(buffer);
                    detectedBank = 'pluxee';
                } else if (filename.includes('picpay')) {
                    transactions = await parsePicPayPDF(buffer);
                    detectedBank = 'picpay';
                } else if (
                    filename.includes('bb') ||
                    filename.includes('banco_brasil') ||
                    filename.includes('banco-brasil') ||
                    filename.includes('bancobrasil') ||
                    filename.includes('banco do brasil') ||
                    filename.includes('banco brasil')
                ) {
                    transactions = await parseBBPDF(buffer);
                    detectedBank = 'bb';
                } else if (
                    filename.includes('caixa') ||
                    filename.includes('cef') ||
                    filename.includes('caixa_economica') ||
                    filename.includes('caixa-economica')
                ) {
                    transactions = await parseCaixaPDF(buffer);
                    detectedBank = 'caixa';
                } else {
                    // Content-based detection fallback
                    let content = '';
                    try {
                        const _req = createRequire(import.meta.url);
                        const pdfMod = _req('pdf-parse');
                        const PDFParseClass = pdfMod.PDFParse || pdfMod;
                        const parser = new PDFParseClass({ data: buffer });
                        const pdfData = await parser.getText();
                        content = pdfData.text;
                        await parser.destroy().catch(() => {});
                    } catch { /* ignore — content remains '' */ }

                    if (content.includes('Extrato de Conta Corrente') || content.includes('Ag. origem') || content.includes('Banco do Brasil')) {
                        transactions = await parseBBPDF(buffer);
                        detectedBank = 'bb';
                    } else if (
                        content.includes('Extrato por período') ||
                        content.includes('CAIXA ECONOMICA FEDERAL') ||
                        (content.toUpperCase().includes('CAIXA') && content.includes('Histórico/Complemento'))
                    ) {
                        transactions = await parseCaixaPDF(buffer);
                        detectedBank = 'caixa';
                    } else if (content.includes('PicPay') || content.includes('picpay')) {
                        transactions = await parsePicPayPDF(buffer);
                        detectedBank = 'picpay';
                    } else if (content.includes('Multibenefícios') || content.includes('Multibenef') || content.includes('Pluxee')) {
                        transactions = await parsePluxeePDF(buffer);
                        detectedBank = 'pluxee';
                    } else {
                        return NextResponse.json({
                            error: 'Banco não reconhecido',
                            details: 'Não foi possível identificar o banco pelo conteúdo do PDF. Renomeie o arquivo incluindo o nome do banco (ex: picpay_extrato.pdf, bb_extrato.pdf).'
                        }, { status: 400 });
                    }
                }
            } catch (err: any) {
                console.error('Generic PDF parse error:', err);
                return NextResponse.json({
                    error: 'Erro ao processar arquivo',
                    details: err.message || 'Erro durante a extração do PDF'
                }, { status: 500 });
            }
        } else {
            return NextResponse.json({
                error: 'Formato não suportado.',
                details: 'Formatos aceitos: Nubank (CSV), Inter (CSV), PicPay (PDF), Pluxee (PDF), Banco do Brasil (PDF), Caixa Econômica Federal (PDF).'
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
            if (process.env.NODE_ENV === 'production') {
                return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
            }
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
                userId = DEFAULT_USER_ID;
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
                category: t.category,
                is_internal_transfer: t.is_internal_transfer,
                // Escopo o external_id pela account_id para permitir que o mesmo extrato
                // seja importado em contas diferentes sem ser bloqueado como duplicata.
                external_id: `${account!.id}_${t.external_id || `${t.date}-${t.description}-${t.amount}`}`,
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
