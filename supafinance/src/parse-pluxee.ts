import pdfParse from 'pdf-parse';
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

function generateExternalId(date: string, time: string, description: string, amount: number): string {
    const raw = `pluxee_${date}_${time}_${description}_${amount.toFixed(2)}`;
    const hash = crypto.createHash('md5').update(raw).digest('hex').substring(0, 12);
    return `pluxee_${date.replace(/-/g, '')}_${hash}`;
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
    const data = await pdfParse(buffer);
    const text = data.text;
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);

    const transactions: ParsedTransaction[] = [];

    const now = new Date();
    let refYear = now.getFullYear();
    let lastMonth = 0;

    let currentDate = '';
    let currentYear = refYear;
    let currentMonth = 0;

    let pendingTime = '';
    let pendingCategory = '';
    let pendingDescription = '';

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Ex: "quinta-feira,26fevereiro"
        if (/^[a-záéíóúãõâêîôûç\-]+,\d{1,2}[a-záéíóúãõâêîôû]+$/i.test(line)) {
            try {
                const parsed = parsePluxeeDate(line, currentYear || refYear, lastMonth);
                currentDate = parsed.date;
                currentYear = parsed.year;
                currentMonth = parsed.month;
                lastMonth = parsed.month;
                pendingTime = '';
                pendingCategory = '';
                pendingDescription = '';
            } catch (e) { }
            continue;
        }

        // Ex: "08:58"
        if (/^(\d{2}:\d{2})$/.test(line)) {
            pendingTime = line;
            pendingCategory = '';
            pendingDescription = '';
            continue;
        }

        // Ex: "R$22,55"
        const amountMatch = line.match(/^R\$?[\s]*([\d.,]+)$/i);
        if (amountMatch && currentDate && pendingTime) {
            try {
                const amount = parseAmount(amountMatch[1]);

                let finalDescription = pendingDescription;
                if (!finalDescription) finalDescription = pendingCategory;
                else if (pendingCategory && pendingDescription) finalDescription = `${pendingCategory} - ${pendingDescription}`;
                else finalDescription = 'Transação';

                const { type, category, is_internal_transfer } = classifyPluxee(finalDescription);

                transactions.push({
                    date: currentDate,
                    description: finalDescription,
                    amount,
                    type,
                    time: pendingTime,
                    category: category || 'ALIMENTACAO', // Fallback
                    external_id: generateExternalId(currentDate, pendingTime, finalDescription, amount),
                    bank: 'pluxee',
                    month: currentDate.substring(0, 7),
                    is_internal_transfer
                });
            } catch (e) { }

            pendingTime = '';
            pendingCategory = '';
            pendingDescription = '';
            continue;
        }

        // Capture category and description lines
        if (pendingTime) {
            if (!pendingCategory) {
                pendingCategory = line;
            } else if (!pendingDescription) {
                pendingDescription = line;
            } else {
                pendingDescription += " " + line;
            }
        }
    }

    // Ordena por data mais recente
    transactions.sort((a, b) => {
        const timeA = a.time || '00:00';
        const timeB = b.time || '00:00';
        const dtA = new Date(`${a.date}T${timeA}:00`).getTime();
        const dtB = new Date(`${b.date}T${timeB}:00`).getTime();
        return dtB - dtA; // decrescente
    });

    return transactions;
}
