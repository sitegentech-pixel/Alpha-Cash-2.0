import pdfParse from 'pdf-parse';
import crypto from 'crypto';

export interface ParsedTransaction {
    date: string;               // YYYY-MM-DD
    time: string | null;
    description: string;
    amount: number;             // always positive
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' | 'INTERNAL_TRANSFER';
    counterparty_name: string | null;
    counterparty_document: string | null;
    counterparty_bank: string | null;
    category: string | null;
    external_id: string;
    bank: 'bb';
    month: string;              // YYYY-MM
    is_internal_transfer: boolean;
}

// ─── Lines to skip entirely ───────────────────────────────────────────────────
const SKIP_PATTERNS: RegExp[] = [
    /^saldo\s+anterior/i,
    /^s\s+a\s+l\s+d\s+o/i,
    /^saldo(\s|$)/i,
    /^invest\.\s+resgate\s+autom/i,
    /^juros/i,
    /^iof/i,
    /^data\s+de\s+d[eé]bito/i,
    /^transa[cç][aã]o\s+efetuada/i,
    /^sac\s+bb/i,
    /^sac\s*/i,
    /^bb\s+rf\s+cp\s+autom[aá]tico/i,
    /^dt\.\s+balancete/i,       // header row
    /^ag\.\s+origem/i,          // header row
    /^hist[oó]rico/i,           // header row
];

// ─── Classify Histórico ───────────────────────────────────────────────────────
function classifyBB(historico: string): {
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' | 'INTERNAL_TRANSFER';
    category: string | null;
    is_internal_transfer: boolean;
} {
    const h = historico.toLowerCase().trim();

    if (h.includes('resgate autom') || h.includes('bb-aplic') || h.includes('aplic.aut')) {
        return { type: 'INTERNAL_TRANSFER', category: 'INVESTIMENTO', is_internal_transfer: true };
    }
    if (h.includes('transfer') && (h.includes('recebida') || h.includes('recebido'))) {
        return { type: 'CREDIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
    }
    if (h.includes('fpm')) {
        return { type: 'CREDIT', category: 'OUTROS', is_internal_transfer: false };
    }
    if (h.includes('ted') || h.includes('doc')) {
        return { type: 'DEBIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
    }
    if (h.includes('darf') || h.includes('impost') || h.includes('rfb')) {
        return { type: 'DEBIT', category: 'OUTROS', is_internal_transfer: false };
    }
    if (h.includes('sanepar') || h.includes('conta [aá]gua') || h.includes('conta agua')) {
        return { type: 'DEBIT', category: 'MORADIA', is_internal_transfer: false };
    }
    if (h.includes('copel') || h.includes('conta luz') || h.includes('energia')) {
        return { type: 'DEBIT', category: 'MORADIA', is_internal_transfer: false };
    }
    if (h.includes('pagto conta tel') || h.includes('telefone')) {
        return { type: 'DEBIT', category: 'ASSINATURA', is_internal_transfer: false };
    }
    if (h.includes('tar doc') || h.includes('tarifa') || h.includes('taxa')) {
        return { type: 'DEBIT', category: 'TARIFA_BANCARIA', is_internal_transfer: false };
    }
    if (h.includes('pagamento de boleto') || h.includes('pgto boleto') || h.includes('pagto boleto')) {
        return { type: 'DEBIT', category: 'OUTROS', is_internal_transfer: false };
    }
    if (h.includes('pix recebido')) {
        return { type: 'CREDIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
    }
    if (h.includes('pix enviado') || h.includes('pix realizado')) {
        return { type: 'DEBIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
    }

    return { type: 'DEBIT', category: null, is_internal_transfer: false };
}

// ─── Parse Brazilian amount string "133.000,00 C" or "125,00 D" ──────────────
// Uses strict Brazilian monetary regex: \b prevents matches starting mid-sequence
// (e.g., won't match "550.616.000.038.693133.000,00" as a single amount).
// Collects all matches; picks the first (amount), ignores the second (running saldo).
function parseBBValueCell(cell: string): { amount: number; suffix: 'C' | 'D' } | null {
    const AMOUNT_RE = /(\d{1,3}(?:\.\d{3})*,\d{2})\s+([CD])/g;
    const matches: Array<{ raw: string; suffix: 'C' | 'D' }> = [];
    let m: RegExpExecArray | null;
    while ((m = AMOUNT_RE.exec(cell)) !== null) {
        matches.push({ raw: m[1], suffix: m[2] as 'C' | 'D' });
    }
    if (matches.length === 0) return null;
    // First match = transaction amount; second (if any) = running saldo (ignored)
    const { raw, suffix } = matches[0];
    const numStr = raw.replace(/\./g, '').replace(',', '.');
    const amount = parseFloat(numStr);
    if (isNaN(amount)) return null;
    return { amount: Math.round(amount * 100) / 100, suffix };
}

// ─── Convert DD/MM/YYYY → YYYY-MM-DD ─────────────────────────────────────────
function convertDate(dateStr: string): string {
    const [day, month, year] = dateStr.trim().split('/');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

// ─── Generate external_id ──────────────────────────────────────────────────────
// Uses DOCUMENT when meaningful; falls back to md5 of cleaned numeric values.
// lineIndex is used as salt when multiple transactions on same day+historico+amount occur.
function generateExternalId(
    date: string,
    documento: string,
    historico: string,
    amount: number,
    lineIndex: number
): string {
    const dateClean = date.replace(/-/g, '');
    const docClean = documento.replace(/[.\s]/g, '');

    if (docClean && docClean !== '0000' && docClean !== '000000000' && docClean !== '0') {
        return `bb_${dateClean}_${docClean}_${lineIndex}`;
    }

    // Use clean numeric value + lineIndex salt to prevent collisions
    const raw = `${date}_${historico.trim()}_${amount.toFixed(2)}_${lineIndex}`;
    const hash = crypto.createHash('md5').update(raw).digest('hex').substring(0, 12);
    return `bb_${dateClean}_${hash}`;
}

// ─── Heuristic: is this line a complement/beneficiary line? ───────────────────
// Rule: does NOT start with a DD/MM date pattern and is reasonably short.
function isComplementLine(line: string): boolean {
    if (/^\d{2}\/\d{2}/.test(line)) return false;       // starts with date → next transaction
    if (SKIP_PATTERNS.some(re => re.test(line))) return false;
    if (line.length > 80) return false;                  // very long = probably noise
    return true;
}

// ─── Main parser ──────────────────────────────────────────────────────────────
export async function parseBBPDF(buffer: Buffer): Promise<ParsedTransaction[]> {
    const data = await pdfParse(buffer);
    const text = data.text;

    // Verify this is a BB statement
    const isBB = text.includes('Extrato de Conta Corrente') ||
        text.includes('Ag. origem') ||
        text.includes('Banco do Brasil');

    if (!isBB) {
        throw new Error('[parse-bb] Arquivo não reconhecido como extrato do Banco do Brasil.');
    }

    const rawLines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const transactions: ParsedTransaction[] = [];
    const errors: string[] = [];

    // ── State machine ──────────────────────────────────────────────────────────
    // BB extracts can be table-based or partially merged per line.
    // Strategy: scan for lines that start with a date token (DD/MM/YYYY or DD/MM)
    // and try to extract transaction fields from the concatenated "row" text.

    for (let i = 0; i < rawLines.length; i++) {
        const line = rawLines[i];

        // Skip header/footer/summary lines
        if (SKIP_PATTERNS.some(re => re.test(line))) continue;

        // Detect a transaction line: starts with DD/MM or DD/MM/YYYY
        const dateMatch = line.match(/^(\d{2}\/\d{2}(?:\/\d{4})?)/);
        if (!dateMatch) continue;

        // ── Try to parse the transaction ────────────────────────────────────────
        try {
            // Some PDFs paste the full row as one line (dataMov, dtBal, agOrig, lote, hist, doc, valor, saldo)
            // Others spread across multiple lines. We join the current line with the next non-date lines
            // up to 2 lines to reconstruct the row.

            let rowText = line;
            let complementLine: string | null = null;

            // Peek at next line for complement (beneficiary name)
            if (i + 1 < rawLines.length && isComplementLine(rawLines[i + 1])) {
                // Check it doesn't look like a value cell
                if (!parseBBValueCell(rawLines[i + 1])) {
                    complementLine = rawLines[i + 1];
                    i++; // consume it
                }
            }

            // Extract date from the row
            const fullDateMatch = rowText.match(/(\d{2}\/\d{2}\/\d{4})/);
            if (!fullDateMatch) continue;
            const date = convertDate(fullDateMatch[1]);

            // Extract value cell: last occurrence of "NNN,NN C/D" (with possible saldo after it)
            const valueResult = parseBBValueCell(rowText);
            if (!valueResult) {
                errors.push(`[BB] Valor não encontrado na linha: ${rowText.substring(0, 80)}`);
                continue;
            }

            const { amount, suffix } = valueResult;

            // Extract documento: sequence of digits that could be a document code
            // Pattern: a long numeric string (8+ digits) that comes after the Histórico section
            // We look for the rightmost number cluster before the value cell
            const docMatch = rowText.match(/\b(\d{5,})\b(?=.*[\d.,]+\s+[CD])/);
            const documento = docMatch ? docMatch[1] : '0';

            // Extract Histórico: remove the leading date tokens and document/lote digits,
            // keep the text part that remains
            let historico = rowText
                .replace(/^\d{2}\/\d{2}(?:\/\d{4})?/, '')  // remove date at start
                .replace(/\d{2}\/\d{2}(?:\/\d{4})?/, '')   // sometimes two dates on same line (dt.balancete + dt.mov)
                .replace(/\b\d{4,}\b/g, '')                  // remove numeric blobs (ag, lote, document)
                .replace(/[\d.]+,\d{2}\s+[CD](\s+[\d.]+,\d{2}\s+[CD])?/, '') // remove value+saldo
                .replace(/\s{2,}/g, ' ')
                .trim();

            // Skip saldo/summary lines that happened to start with a date
            const isSkippableLine =
                SKIP_PATTERNS.some(re => re.test(historico)) ||
                historico.length < 3 ||
                amount === 0;

            if (isSkippableLine) continue;

            // Append complement to description if present
            const fullDescription = complementLine
                ? `${historico} - ${complementLine.trim()}`
                : historico;

            const classification = classifyBB(historico);

            // Reconcile C/D suffix with classification
            // Suffix is the authority for direction
            let type = classification.type;
            if (type !== 'INTERNAL_TRANSFER') {
                type = suffix === 'C' ? 'CREDIT' : 'DEBIT';
            }

            const external_id = generateExternalId(date, documento, historico, amount, i);

            transactions.push({
                date,
                time: null,
                description: fullDescription || historico,
                amount,
                type,
                counterparty_name: complementLine?.trim() ?? null,
                counterparty_document: null,
                counterparty_bank: null,
                category: classification.category,
                external_id,
                bank: 'bb',
                month: date.substring(0, 7),
                is_internal_transfer: classification.is_internal_transfer,
            });

        } catch (err: any) {
            errors.push(`[BB] Linha ignorada (${i}): ${err.message} | ${line.substring(0, 60)}`);
        }
    }

    if (errors.length > 0) {
        console.warn('[parse-bb] Erros durante parsing:');
        errors.forEach(e => console.warn(' ', e));
    }

    // Rollback guard: if nothing was parsed, fail loudly
    if (transactions.length === 0) {
        throw new Error(
            '[parse-bb] Nenhuma transação encontrada. O formato do PDF pode ter mudado ou não é um extrato BB válido.'
        );
    }

    console.log(`[parse-bb] ${transactions.length} transações parseadas | ${errors.length} erros`);

    return transactions.sort((a, b) => (a.date > b.date ? -1 : 1));
}
