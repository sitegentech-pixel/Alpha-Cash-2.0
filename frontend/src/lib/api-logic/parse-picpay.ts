import type { ParsedTransaction } from './parse-nubank';

/**
 * Parse PicPay PDF bank statement
 */
export async function parsePicPayPDF(buffer: Buffer): Promise<ParsedTransaction[]> {
    // Use pdf-parse v2.4.5+ class-based API
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: buffer });

    const result = await parser.getText();
    const text = result.text;
    const transactions: ParsedTransaction[] = [];
    const transactionRegex = /(\d{2}\/\d{2}\/\d{4})\n(\d{2}:\d{2}:\d{2})\n(.+?)(- R\$|R\$) ([\d.,]+)/g;

    let match;
    while ((match = transactionRegex.exec(text)) !== null) {
        const [, dateStr, timeStr, description, sign, amountStr] = match;
        try {
            const date = convertDate(dateStr);
            const amount = parseBrazilianAmount(amountStr);
            const hasNegativeSign = sign.trim() === '- R$';
            const type = detectTransactionType(description.trim(), hasNegativeSign);
            const external_id = generateExternalId(dateStr, timeStr);

            transactions.push({
                date,
                description: description.trim(),
                amount,
                type,
                external_id,
            });
        } catch (error) {
            console.warn(`Failed to parse transaction at ${dateStr} ${timeStr}:`, error);
            continue;
        }
    }

    transactions.sort((a, b) => b.date.localeCompare(a.date));
    return transactions;
}

function parseBrazilianAmount(valueStr: string): number {
    let clean = valueStr.replace(/R\$/g, '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
    const num = parseFloat(clean);
    if (isNaN(num)) throw new Error(`Invalid amount: ${valueStr}`);
    return Math.round(num * 100) / 100;
}

function detectTransactionType(description: string, hasNegativeSign: boolean): 'CREDIT' | 'DEBIT' {
    if (hasNegativeSign) return 'DEBIT';
    const debitKeywords = ['Enviado', 'Pagamento', 'Cobrança', 'Pago'];
    const creditKeywords = ['Recebido', 'Depósito', 'Entrada'];
    const descLower = description.toLowerCase();
    for (const keyword of debitKeywords) {
        if (descLower.includes(keyword.toLowerCase())) return 'DEBIT';
    }
    for (const keyword of creditKeywords) {
        if (descLower.includes(keyword.toLowerCase())) return 'CREDIT';
    }
    return 'DEBIT';
}

function generateExternalId(dateStr: string, timeStr: string): string {
    const dateClean = dateStr.replace(/\//g, '');
    const timeClean = timeStr.replace(/:/g, '');
    return `picpay_${dateClean}_${timeClean}`;
}

function convertDate(ddmmyyyy: string): string {
    const [day, month, year] = ddmmyyyy.split('/');
    return `${year}-${month}-${day}`;
}
