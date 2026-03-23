import { createRequire } from 'module';
import crypto from 'crypto';

export interface ParsedTransaction {
    date: string;
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT' | 'INTERNAL_TRANSFER';
    time?: string;
    category?: string;
    external_id: string;
    bank: 'pluxee';
    month: string;
    is_internal_transfer?: boolean;
}

// Meses em português → número
const MONTH_MAP: Record<string, string> = {
    janeiro: '01', fevereiro: '02', 'março': '03', marco: '03',
    abril: '04', maio: '05', junho: '06', julho: '07',
    agosto: '08', setembro: '09', outubro: '10', novembro: '11', dezembro: '12',
};

/**
 * Converte "quinta-feira,26fevereiro" em YYYY-MM-DD
 */
function parsePluxeeDate(dateHeader: string, referenceYear: number, lastMonth: number): { date: string; year: number; month: number } {
    // Remove dia da semana, ex: "quinta-feira,26fevereiro" → "26fevereiro"
    const cleaned = dateHeader.replace(/^[a-záéíóúãõâêîôûàèìòùç\-]+,/i, '').trim();
    const match = cleaned.match(/^(\d{1,2})([a-záéíóúãõâêîôûàèìòùç]+)$/i);
    if (!match) throw new Error("Invalid date match: " + cleaned);

    const day = match[1].padStart(2, '0');
    const monthName = match[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const monthNum = MONTH_MAP[monthName] || '01';
    const month = parseInt(monthNum, 10);

    // Inferência de ano
    let year = referenceYear;
    if (month > lastMonth && lastMonth !== 0) {
        year = referenceYear - 1;
    }

    return {
        date: `${year}-${monthNum}-${day}`,
        year,
        month,
    };
}

function parseAmount(valueStr: string): number {
    const cleaned = valueStr.replace(/R\$\s?/, '').replace(/\./g, '').replace(',', '.').trim();
    const num = parseFloat(cleaned);
    if (isNaN(num)) throw new Error(`Valor inválido: ${valueStr}`);
    return Math.round(num * 100) / 100;
}

function generateExternalId(transaction: ParsedTransaction): string {
    const raw = `pluxee_${transaction.date}_${transaction.time || '00:00'}_${transaction.description}_${transaction.amount.toFixed(2)}`;
    const hash = crypto.createHash('md5').update(raw).digest('hex').substring(0, 12);
    return `pluxee_${transaction.date.replace(/-/g, '')}_${hash}`;
}

function classifyPluxee(description: string): {
    type: 'CREDIT' | 'DEBIT' | 'INTERNAL_TRANSFER';
    category?: string;
    is_internal_transfer: boolean;
} {
    const d = description.toUpperCase().replace(/\s/g, '');

    if (d.includes('DISPONIBILIZACAODEBENEFICIO') || d.includes('TRANSFERENCIA(CREDITO)') || d.includes('TRANSFERÊNCIA(CRÉDITO)')) {
        return { type: 'INTERNAL_TRANSFER', category: 'TRANSFERENCIA', is_internal_transfer: true };
    }
    if (d.includes('TRANSFERENCIA(DEBITO)') || d.includes('TRANSFERÊNCIA(DÉBITO)')) {
        return { type: 'INTERNAL_TRANSFER', category: 'TRANSFERENCIA', is_internal_transfer: true };
    }
    if (d.includes('COMPRANOALIMENTAÇÃO') || d.includes('ALIMENTAÇÃO') || d.includes('ALIMENTACAO')) {
        return { type: 'DEBIT', category: 'SUPERMERCADO', is_internal_transfer: false };
    }
    if (d.includes('COMPRANOREFEIÇÃO') || d.includes('REFEIÇÃO') || d.includes('REFEICAO')) {
        return { type: 'DEBIT', category: 'RESTAURANTE', is_internal_transfer: false };
    }

    return { type: 'DEBIT', is_internal_transfer: false };
}

export async function parsePluxeePDF(buffer: Buffer): Promise<ParsedTransaction[]> {
    const _req = createRequire(import.meta.url);
    const pdfParseModule = _req('pdf-parse');
    const PDFParse = pdfParseModule.PDFParse || pdfParseModule;
    let text: string;
    try {
        const parser = new PDFParse({ data: buffer });
        const pdfResult = await parser.getText();
        await parser.destroy();
        text = typeof pdfResult === 'string' ? pdfResult : (pdfResult?.text ?? '');
    } catch (err: any) {
        throw new Error(`[parse-pluxee] Falha ao extrair texto do PDF: ${err.message}`);
    }
    const lines = text.split('\n').map((l: string) => l.trim()).filter((l: string) => l.length > 0);

    const transactions: ParsedTransaction[] = [];

    let currentYear = new Date().getFullYear();
    let lastMonth = -1;
    let currentDateStr = '';

    const monthMap: Record<string, string> = {
        'janeiro': '01', 'fevereiro': '02', 'março': '03', 'marco': '03',
        'abril': '04', 'maio': '05', 'junho': '06', 'julho': '07',
        'agosto': '08', 'setembro': '09', 'outubro': '10',
        'novembro': '11', 'dezembro': '12'
    };

    let i = 0;
    while (i < lines.length) {
        const line = lines[i];

        // Pula paginação
        if (line.match(/^--\s*\d+\s*of\s*\d+\s*--$/i)) {
            i++; continue;
        }

        // Detecta dia: "quinta-feira, 26 fevereiro"
        const dayMatch = line.match(/^([a-zçãõáéíóú\-]+),\s*(\d{1,2})\s+([a-zçãõáéíóú]+)$/i);
        if (dayMatch) {
            const day = dayMatch[2].padStart(2, '0');
            const monthName = dayMatch[3].toLowerCase();
            const monthStr = monthMap[monthName] || '01';
            const monthNum = parseInt(monthStr, 10);

            // Se o mês aumentou muito (ex: de Jan (1) para Dez (12)), voltamos um ano
            // Isso é para lidar com virada de ano no extrato (ex: extrato de Jan/2024 que começa com Dez/2023)
            if (lastMonth !== -1 && monthNum > lastMonth && lastMonth !== 12) { // lastMonth !== 12 to avoid decrementing year if going from Dec to Jan
                currentYear--;
            } else if (lastMonth === 12 && monthNum === 1) { // If going from Dec to Jan, year should increment, but we assume currentYear is already the latest.
                // No change needed, currentYear is already correct for the new year.
            }
            lastMonth = monthNum;

            currentDateStr = `${currentYear}-${monthStr}-${day}`;
            i++;
            continue;
        }

        // Detecta hora e tipo "08:58 Compra no Alimentação"
        const timeMatch = line.match(/^(\d{2}:\d{2})\s+(.+)$/);
        if (timeMatch && currentDateStr) {
            const timeStr = timeMatch[1] + ':00';
            const typeCategory = timeMatch[2].trim();

            if (i + 1 < lines.length) {
                const detailLine = lines[i + 1];
                // "CARREFOUR JOAO PESSOA R$ 22,55" ou "TRANSFERENCIA (CREDITO) R$ 10,00"
                const detailMatch = detailLine.match(/^(.*?)\s+R\$\s*([\d.,]+)$/i);

                if (detailMatch) {
                    const description = detailMatch[1].trim() || typeCategory;
                    const amountStr = detailMatch[2];

                    let amount = parseFloat(amountStr.replace(/\./g, '').replace(',', '.'));
                    let type: 'CREDIT' | 'DEBIT' | 'INTERNAL_TRANSFER' = 'DEBIT'; // Pluxee default is Debit
                    let is_internal_transfer = false;

                    // Creditos podem ser inferidos pela categoria ou descricao
                    if (typeCategory.toUpperCase().includes('CREDITO') ||
                        description.toUpperCase().includes('CREDITO') ||
                        typeCategory.toUpperCase().includes('DISPONIBILIZACAO DE BENEFICIO')) {
                        type = 'CREDIT';
                    } else if (typeCategory.toUpperCase().includes('DEBITO') ||
                        description.toUpperCase().includes('DEBITO')) {
                        type = 'DEBIT';
                        amount = -Math.abs(amount);
                    } else {
                        amount = -Math.abs(amount);
                    }

                    if (typeCategory.toUpperCase().includes('TRANSFERENCIA') || description.toUpperCase().includes('TRANSFERENCIA')) {
                        type = 'INTERNAL_TRANSFER';
                        is_internal_transfer = true;
                    }

                    // Inferir categoria real (Pluxee defaults)
                    let finalCategory = 'OUTROS';
                    if (typeCategory.toLowerCase().includes('alimentação') || typeCategory.toLowerCase().includes('alimentacao')) finalCategory = 'ALIMENTACAO';
                    if (typeCategory.toLowerCase().includes('refeição') || typeCategory.toLowerCase().includes('refeicao')) finalCategory = 'REFEICAO';
                    if (is_internal_transfer) finalCategory = 'TRANSFERENCIA';


                    const transaction: ParsedTransaction = {
                        date: currentDateStr,
                        time: timeStr,
                        description: description,
                        amount: amount,
                        type: type,
                        category: finalCategory,
                        external_id: '', // Will be generated below
                        bank: 'pluxee',
                        month: currentDateStr.substring(0, 7),
                        is_internal_transfer: is_internal_transfer
                    };

                    transaction.external_id = generateExternalId(transaction);
                    transactions.push(transaction);

                    i += 2; // Pula a linha de detail
                    continue;
                }
            }
        }
        i++;
    }

    console.log(`[Pluxee] Successfully parsed ${transactions.length} transactions`);
    transactions.sort((a, b) => {
        const timeA = a.time || '00:00';
        const timeB = b.time || '00:00';
        const dtA = new Date(`${a.date}T${timeA}:00`).getTime();
        const dtB = new Date(`${b.date}T${timeB}:00`).getTime();
        return dtB - dtA; // decrescente
    });

    return transactions;
}
