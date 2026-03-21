import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import { parseNubankCSV } from '@/lib/api-logic/parse-nubank';
import { parsePicPayPDF } from '@/lib/api-logic/parse-picpay';
import { parseInterCSV } from '@/lib/api-logic/parse-inter';
import { parsePluxeePDF } from '@/lib/api-logic/parse-pluxee';
import { parseBBPDF } from '@/lib/api-logic/parse-bb';
import { parseCaixaPDF } from '@/lib/api-logic/parse-caixa';
import { parseOFX } from '@/lib/api-logic/parse-ofx';
import { detectBank, type SupportedBank } from '@/lib/api-logic/detect-bank';
import { supabase, createAuthClient } from '@/lib/api-logic/supabase-admin';

export const runtime = 'nodejs';

const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID ?? '';

// Parsers para PDFs (recebem Buffer)
const PDF_PARSERS: Partial<Record<SupportedBank, (buf: Buffer) => Promise<any[]>>> = {
    picpay: parsePicPayPDF,
    pluxee: parsePluxeePDF,
    bb:     parseBBPDF,
    caixa:  parseCaixaPDF,
};

// Parsers para CSVs (recebem string)
const CSV_PARSERS: Partial<Record<SupportedBank, (content: string) => any[]>> = {
    nubank: parseNubankCSV,
    inter:  parseInterCSV,
};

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

        let transactions: any[];
        let detectedBank: SupportedBank;

        // ── CSV ──────────────────────────────────────────────────────────────
        if (filename.endsWith('.csv')) {
            const content = buffer.toString('utf-8');

            detectedBank = detectBank(content);

            if (detectedBank === 'unknown' || !CSV_PARSERS[detectedBank]) {
                return NextResponse.json({
                    error: 'bank_not_detected',
                    message: 'Não conseguimos identificar o banco deste arquivo CSV. Certifique-se de que é um extrato exportado diretamente pelo Nubank ou Inter.',
                }, { status: 422 });
            }

            try {
                transactions = CSV_PARSERS[detectedBank]!(content);
            } catch (err: any) {
                console.error(`[import] Erro no parser CSV de ${detectedBank}:`, err);
                return NextResponse.json({
                    error: 'Erro ao processar arquivo',
                    message: err.message || 'Formato CSV inválido ou incompatível.',
                }, { status: 422 });
            }

        // ── PDF ──────────────────────────────────────────────────────────────
        } else if (filename.endsWith('.pdf')) {
            let extractedText = '';
            try {
                const _req = createRequire(import.meta.url);
                const pdfParseModule = _req('pdf-parse');
                const PDFParse = pdfParseModule.PDFParse || pdfParseModule;
                try {
                    // pdf-parse v2: class API
                    const parser = new PDFParse({ data: buffer });
                    const raw = await parser.getText();
                    // getText() may return string or { text: string } depending on version
                    extractedText = typeof raw === 'string' ? raw : (raw?.text ?? '');
                    await parser.destroy().catch(() => {});
                } catch {
                    // pdf-parse v1: function API fallback
                    if (typeof pdfParseModule === 'function') {
                        const data = await pdfParseModule(buffer);
                        extractedText = typeof data === 'string' ? data : (data?.text ?? '');
                    }
                }
            } catch (err: any) {
                // Extraction for detection failed — log and continue with 'unknown'
                // The individual parsers will do their own extraction and give a precise error
                console.error('[import] PDF text extraction for detection failed:', err);
            }

            try {
                detectedBank = detectBank(extractedText);
            } catch {
                detectedBank = 'unknown';
            }

            if (detectedBank === 'unknown') {
                return NextResponse.json({
                    error: 'bank_not_detected',
                    message: 'Não conseguimos identificar o banco deste extrato PDF. Verifique se é um extrato oficial de um dos bancos suportados: PicPay, Pluxee, Banco do Brasil ou Caixa Econômica Federal.',
                }, { status: 422 });
            }

            const pdfParser = PDF_PARSERS[detectedBank];
            if (!pdfParser) {
                return NextResponse.json({
                    error: 'bank_not_detected',
                    message: `O banco detectado (${detectedBank}) não possui suporte a importação via PDF.`,
                }, { status: 422 });
            }

            try {
                transactions = await pdfParser(buffer);
            } catch (err: any) {
                console.error(`[import] Erro no parser PDF de ${detectedBank}:`, err);
                return NextResponse.json({
                    error: 'Erro ao processar arquivo',
                    message: err.message || 'Falha ao extrair transações do PDF.',
                }, { status: 500 });
            }

        // ── OFX / QFX ────────────────────────────────────────────────────────
        } else if (filename.endsWith('.ofx') || filename.endsWith('.qfx')) {
            const content = buffer.toString('utf-8');

            if (!content.includes('<OFX>') && !content.includes('<STMTTRN>')) {
                return NextResponse.json({
                    error: 'bank_not_detected',
                    message: 'O arquivo não parece ser um OFX válido. Verifique se foi exportado corretamente pelo seu banco.',
                }, { status: 422 });
            }

            try {
                transactions = parseOFX(content);
            } catch (err: any) {
                console.error('[import] Erro no parser OFX:', err);
                return NextResponse.json({
                    error: 'Erro ao processar arquivo',
                    message: err.message || 'Falha ao extrair transações do OFX.',
                }, { status: 500 });
            }

            detectedBank = (transactions[0]?.bank as SupportedBank) ?? 'ofx';

        // ── Formato não suportado ─────────────────────────────────────────────
        } else {
            return NextResponse.json({
                error: 'Formato não suportado.',
                message: 'Formatos aceitos: Nubank/Inter (CSV), PicPay/Pluxee/BB/Caixa (PDF), qualquer banco (OFX/QFX).',
            }, { status: 400 });
        }

        // ── Validação: ao menos 1 transação ──────────────────────────────────
        if (!transactions || transactions.length === 0) {
            return NextResponse.json({
                error: 'no_transactions',
                message: 'Nenhuma transação foi encontrada neste arquivo. Verifique se é um extrato bancário válido.',
            }, { status: 422 });
        }

        // ── Autenticação ──────────────────────────────────────────────────────
        const authHeader = req.headers.get('authorization');
        let userId: string;
        let userSupabase: ReturnType<typeof createAuthClient> | typeof supabase;

        if (authHeader) {
            const token = authHeader.replace('Bearer ', '');
            const { data: { user }, error: authError } = await supabase.auth.getUser(token);
            if (authError || !user) {
                return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
            }
            userId = user.id;
            userSupabase = createAuthClient(token);
        } else {
            if (process.env.NODE_ENV === 'production') {
                return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
            }
            const { data: existingAccounts } = await supabase
                .from('accounts')
                .select('user_id')
                .limit(1);

            userId = existingAccounts && existingAccounts.length > 0
                ? existingAccounts[0].user_id
                : DEFAULT_USER_ID;
            userSupabase = supabase;
        }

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
            console.error('[import] Erro no bulk insert:', insertError);
            throw new Error(`Erro ao salvar transações: ${insertError.message}`);
        }

        const insertedCount  = inserted?.length ?? 0;
        const duplicateCount = transactions.length - insertedCount;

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
        console.error('[import] Erro inesperado:', error);
        return NextResponse.json({
            error: 'Erro ao processar arquivo',
            message: error.message,
        }, { status: 500 });
    }
}
