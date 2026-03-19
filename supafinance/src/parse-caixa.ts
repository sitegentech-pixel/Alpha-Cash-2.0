import pdfParse from 'pdf-parse';
import crypto from 'crypto';

export interface ParsedTransaction {
    date: string;               // YYYY-MM-DD
    time: string | null;        // HH:MM:SS
    description: string;
    amount: number;             // always positive
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' | 'INTERNAL_TRANSFER';
    counterparty_name: string | null;
    counterparty_document: string | null;
    counterparty_bank: string | null;
    category: string | null;
    external_id: string;
    bank: 'caixa';
    month: string;              // YYYY-MM
    is_internal_transfer: boolean;
}

// ─── Lines to skip entirely ───────────────────────────────────────────────────
const SKIP_PATTERNS: RegExp[] = [
    /^saldo\s+dia/i,
    /^saldo\s+anterior/i,
    /^cliente/i,
    /^conta/i,
    /^m[eê]s/i,
    /^per[ií]odo/i,
    /^al[oô]\s+caixa/i,
    /^sac\s+caixa/i,
    /^ouvidoria/i,
    /^#pessoal/i,
    /^extrato\s+por\s+per[ií]odo/i,
    /^data$/i,
    /^hist[oó]rico/i,
    /^favorecido/i,
    /^nr\.\s*doc/i,
];

// ─── Classify Histórico/Complemento ──────────────────────────────────────────
function classifyCaixa(historico: string): {
    type: 'CREDIT' | 'DEBIT' | 'INTERNAL_TRANSFER';
    category: string | null;
    is_internal_transfer: boolean;
} {
    const h = historico.toUpperCase().replace(/\s+/g, ' ').trim();

    if (h.includes('PIX RECEBIDO')) {
        return { type: 'CREDIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
    }
    if (h.includes('PIX ENVIADO') || h.includes('PIX REALIZADO')) {
        return { type: 'DEBIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
    }
    if (h.includes('DEBITO PRESTACAO HAB') || h.includes('DÉBITO PRESTAÇÃO HAB')) {
        return { type: 'DEBIT', category: 'MORADIA', is_internal_transfer: false };
    }
    if (h.includes('FGTS')) {
        return { type: 'CREDIT', category: 'OUTROS', is_internal_transfer: false };
    }
    if (h.includes('POUPAN') || h.includes('POUPANÇA')) {
        return { type: 'INTERNAL_TRANSFER', category: 'INVESTIMENTO', is_internal_transfer: true };
    }
    if (h.includes('SAQUE')) {
        return { type: 'DEBIT', category: 'SAQUE', is_internal_transfer: false };
    }
    if (h.includes('TED') || h.includes('DOC') || h.includes('TRANSFER')) {
        return { type: 'DEBIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
    }
    if (h.includes('TARIFAS') || h.includes('TARIFA')) {
        return { type: 'DEBIT', category: 'TARIFA_BANCARIA', is_internal_transfer: false };
    }
    if (h.includes('SALARIO') || h.includes('SALÁRIO') || h.includes('FOLHA')) {
        return { type: 'CREDIT', category: 'SALARIO', is_internal_transfer: false };
    }

    return { type: 'DEBIT', category: null, is_internal_transfer: false };
}

// ─── Parse "300,00 C" or "602,13 D" → amount + suffix ────────────────────────
function parseCaixaAmount(str: string): { amount: number; suffix: 'C' | 'D' } | null {
    const match = str.trim().match(/^([\d.]+,\d{2})\s*([CD])$/);
    if (!match) return null;

    const numStr = match[1].replace(/\./g, '').replace(',', '.');
    const amount = parseFloat(numStr);
    if (isNaN(amount)) return null;

    return { amount: Math.round(amount * 100) / 100, suffix: match[2] as 'C' | 'D' };
}

// ─── Parse "DD/MM/YYYY - HH:MM:SS" → { date, time } ─────────────────────────
function parseCaixaDateTime(str: string): { date: string; time: string } | null {
    const match = str.match(/(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2}:\d{2}:\d{2})/);
    if (!match) return null;
    return {
        date: `${match[3]}-${match[2]}-${match[1]}`,
        time: match[4],
    };
}

// ─── Extract visible CPF/CNPJ digits from masked string "***712.584***" ──────
function extractVisibleDocument(masked: string | null): string | null {
    if (!masked) return null;
    // Remove asterisks, dashes, slashes, dots, and spaces; keep only digits
    const digits = masked.replace(/[*.\-/\s]/g, '').replace(/\D/g, '');
    return digits.length > 0 ? digits : null;
}

// ─── Generate external_id ─────────────────────────────────────────────────────
function generateExternalId(
    date: string,
    time: string | null,
    nrDoc: string,
    historico: string,
    amount: number
): string {
    const dateClean = date.replace(/-/g, '');
    const docClean = nrDoc.replace(/\D/g, '');

    if (docClean && docClean !== '000000' && docClean !== '0') {
        return `caixa_${dateClean}_${docClean}`;
    }

    // Hash on clean data using parsed numeric amount (not raw string)
    const raw = `${date}_${time ?? ''}_${historico.trim()}_${amount.toFixed(2)}`;
    const hash = crypto.createHash('md5').update(raw).digest('hex').substring(0, 12);
    return `caixa_${dateClean}_${hash}`;
}

// ─── Main parser ──────────────────────────────────────────────────────────────
export async function parseCaixaPDF(buffer: Buffer): Promise<ParsedTransaction[]> {
    const data = await pdfParse(buffer);
    const text = data.text;

    // Verify this is a Caixa statement
    const isCaixa =
        text.includes('Extrato por período') ||
        text.includes('CAIXA ECONOMICA FEDERAL') ||
        text.toUpperCase().includes('CAIXA') && text.includes('Histórico/Complemento');

    if (!isCaixa) {
        throw new Error('[parse-caixa] Arquivo não reconhecido como extrato da Caixa Econômica Federal.');
    }

    const rawLines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const transactions: ParsedTransaction[] = [];
    const errors: string[] = [];

    // ── State machine ──────────────────────────────────────────────────────────
    // The Caixa PDF layout spreads one transaction across 3-5 consecutive lines:
    //   Line 1: "DD/MM/YYYY - HH:MM:SS"
    //   Line 2: Nr. Doc (e.g. "052006")
    //   Line 3: Histórico/Complemento (e.g. "PIX RECEBIDO")
    //   Line 4: Favorecido (optional, e.g. "Gabrielly Padilha")
    //   Line 5: CPF/CNPJ (optional, masked)
    //   Line 6: Valor (e.g. "300,00 C")
    //   Line 7: Saldo (e.g. "548,17 C") — skip

    let i = 0;
    while (i < rawLines.length) {
        const line = rawLines[i];

        // Skip noise lines
        if (SKIP_PATTERNS.some(re => re.test(line))) {
            i++;
            continue;
        }

        // Detect a transaction start: date+time line
        const dtResult = parseCaixaDateTime(line);
        if (!dtResult) {
            i++;
            continue;
        }

        const { date, time } = dtResult;
        i++;

        try {
            // Collect the following non-date lines until we hit another date or SALDO DIA
            const fields: string[] = [];
            while (i < rawLines.length) {
                const next = rawLines[i];
                if (parseCaixaDateTime(next)) break;           // next transaction
                if (/^saldo\s+dia/i.test(next)) break;        // day separator
                if (SKIP_PATTERNS.some(re => re.test(next))) { i++; continue; }
                fields.push(next);
                i++;
            }

            // fields[0] → Nr. Doc
            // fields[1] → Histórico/Complemento
            // fields[2] → Favorecido OR Amount (if no favorecido)
            // fields[3] → CPF/CNPJ OR Amount
            // fields[last] → Saldo (skip); fields[last-1] → Valor com sufixo

            if (fields.length < 2) {
                errors.push(`[CAIXA] Campos insuficientes em ${date} ${time}: ${fields.join(' | ')}`);
                continue;
            }

            const nrDoc = fields[0] ?? '000000';
            const historico = fields[1] ?? '';

            // Find amount field: scan backwards for "NNN,NN C/D"
            let amountResult: { amount: number; suffix: 'C' | 'D' } | null = null;
            let amountIdx = -1;
            for (let j = fields.length - 1; j >= 2; j--) {
                amountResult = parseCaixaAmount(fields[j]);
                if (amountResult) { amountIdx = j; break; }
            }

            // The field just before amount (after historico and nrDoc) might be favorecido or CPF
            let favorecido: string | null = null;
            let docMasked: string | null = null;

            if (amountIdx > 2) {
                // We have at least one field between historico and amount
                const extras = fields.slice(2, amountIdx);
                // Last of extras that looks like a CPF/CNPJ mask
                for (const f of extras) {
                    if (/\*{2,}/.test(f) || /^\*{0,3}[\d./*-]+\*{0,3}$/.test(f)) {
                        docMasked = f;
                    } else {
                        favorecido = f;
                    }
                }
            }

            if (!amountResult) {
                errors.push(`[CAIXA] Valor não encontrado em ${date} ${time}: ${fields.join(' | ')}`);
                continue;
            }

            const { amount, suffix } = amountResult;
            const classification = classifyCaixa(historico);

            // Suffix is the authority for direction
            let type = classification.type;
            if (type !== 'INTERNAL_TRANSFER') {
                type = suffix === 'C' ? 'CREDIT' : 'DEBIT';
            }

            // If PIX RECEBIDO and we have a favorecido from fields, use it
            const counterpartyName = favorecido?.trim() ?? null;

            transactions.push({
                date,
                time,
                description: historico.trim(),
                amount,
                type,
                counterparty_name: counterpartyName,
                counterparty_document: extractVisibleDocument(docMasked),
                counterparty_bank: null,
                category: classification.category,
                external_id: generateExternalId(date, time, nrDoc, historico, amount),
                bank: 'caixa',
                month: date.substring(0, 7),
                is_internal_transfer: classification.is_internal_transfer,
            });

        } catch (err: any) {
            errors.push(`[CAIXA] Erro em ${date}: ${err.message}`);
        }
    }

    if (errors.length > 0) {
        console.warn('[parse-caixa] Erros durante parsing:');
        errors.forEach(e => console.warn(' ', e));
    }

    // Rollback guard
    if (transactions.length === 0) {
        throw new Error(
            '[parse-caixa] Nenhuma transação encontrada. O formato do PDF pode ter mudado ou não é um extrato CAIXA válido.'
        );
    }

    console.log(`[parse-caixa] ${transactions.length} transações parseadas | ${errors.length} erros`);

    return transactions.sort((a, b) => {
        const dtA = `${a.date}T${a.time ?? '00:00:00'}`;
        const dtB = `${b.date}T${b.time ?? '00:00:00'}`;
        return dtA > dtB ? -1 : 1;
    });
}
