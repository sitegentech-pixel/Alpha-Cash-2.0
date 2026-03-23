import { NextRequest, NextResponse } from 'next/server';
import { parseNubankCSV } from '@/lib/api-logic/parse-nubank';
import { parsePicPayPDF } from '@/lib/api-logic/parse-picpay';
import { parseInterCSV } from '@/lib/api-logic/parse-inter';
import { parsePluxeePDF } from '@/lib/api-logic/parse-pluxee';
import { parseBBPDF } from '@/lib/api-logic/parse-bb';
import { parseCaixaPDF } from '@/lib/api-logic/parse-caixa';
import { parseOFX } from '@/lib/api-logic/parse-ofx';
import { detectBank, detectBankFromFilename, type SupportedBank } from '@/lib/api-logic/detect-bank';
import { extractTextFromPDF } from '@/lib/api-logic/pdf-extract';
import crypto from 'crypto';
import redis from '@/lib/redis';

export const runtime = 'nodejs';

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
                console.error(`[import:preview] Erro no parser CSV de ${detectedBank}:`, err);
                return NextResponse.json({
                    error: 'Erro ao processar arquivo',
                    details: err.message || 'Formato CSV inválido ou incompatível.',
                }, { status: 422 });
            }

        // ── PDF ──────────────────────────────────────────────────────────────
        } else if (filename.endsWith('.pdf')) {
            // Extrai texto uma vez — usado para detecção e, se necessário, diagnóstico
            let extractedText = '';
            try {
                extractedText = await extractTextFromPDF(buffer);
            } catch (err: any) {
                console.error('[import:preview] Falha ao extrair texto do PDF:', err);
                return NextResponse.json({
                    error: 'Erro ao processar arquivo',
                    details: 'Não foi possível ler o conteúdo do PDF. O arquivo pode estar corrompido ou protegido por senha.',
                }, { status: 500 });
            }

            detectedBank = detectBank(extractedText);

            // Fallback: try to detect bank from filename
            if (detectedBank === 'unknown') {
                detectedBank = detectBankFromFilename(filename);
            }

            if (detectedBank === 'unknown') {
                console.error('[import:preview] DETECT_BANK_FAILED', {
                    filename,
                    textLength: extractedText.length,
                    textPreview: extractedText.slice(0, 500),
                });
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
                console.error(`[import:preview] Erro no parser PDF de ${detectedBank}:`, err);
                return NextResponse.json({
                    error: 'Erro ao processar arquivo',
                    details: err.message || 'Falha ao extrair transações do PDF.',
                }, { status: 500 });
            }

        // ── OFX / QFX ────────────────────────────────────────────────────────
        } else if (filename.endsWith('.ofx') || filename.endsWith('.qfx')) {
            const content = buffer.toString('utf-8');

            if (!content.includes('<OFX>') && !content.includes('<STMTTRN>')) {
                return NextResponse.json({
                    error: 'bank_not_detected',
                    message: 'O arquivo não parece ser um OFX válido. Verifique se o arquivo foi exportado corretamente pelo seu banco.',
                }, { status: 422 });
            }

            try {
                transactions = parseOFX(content);
            } catch (err: any) {
                console.error('[import:preview] Erro no parser OFX:', err);
                return NextResponse.json({
                    error: 'Erro ao processar arquivo',
                    details: err.message || 'Falha ao extrair transações do OFX.',
                }, { status: 500 });
            }

            const ofxBank = transactions[0]?.bank ?? 'ofx';
            detectedBank = (ofxBank as SupportedBank) ?? 'ofx';

        // ── Formato não suportado ─────────────────────────────────────────────
        } else {
            return NextResponse.json({
                error: 'Formato não suportado.',
                details: 'Formatos aceitos: Nubank (CSV), Inter (CSV), PicPay (PDF), Pluxee (PDF), Banco do Brasil (PDF), Caixa Econômica Federal (PDF), qualquer banco (OFX/QFX).',
            }, { status: 400 });
        }

        // ── Validação: ao menos 1 transação deve ter sido extraída ────────────
        if (!transactions || transactions.length === 0) {
            return NextResponse.json({
                error: 'no_transactions',
                message: 'Nenhuma transação foi encontrada neste arquivo. Verifique se é um extrato bancário válido e não um arquivo gerado pelo próprio sistema.',
            }, { status: 422 });
        }

        // ── Salvar no Redis para Preview ──────────────────────────────────────
        const previewId = crypto.randomUUID();
        const dataToSave = {
            transactions,
            detectedBank
        };
        // TTL de 10 minutos
        await redis.set(`import:preview:${previewId}`, JSON.stringify(dataToSave), { ex: 600 } as any);

        return NextResponse.json({
            success: true,
            bank: detectedBank,
            count: transactions.length,
            transactions,
            previewId
        });

    } catch (error: any) {
        console.error('[import:preview] Erro inesperado:', error);
        return NextResponse.json({
            error: 'Erro ao processar arquivo',
            details: error.message,
        }, { status: 500 });
    }
}
