import crypto from 'crypto';
import { extractTextFromPDF } from './pdf-extract';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface BalanceSnapshot {
    date: string;    // YYYY-MM-DD
    balance: number;
}

export interface ParsedBradescoTransaction {
    date: string;
    month: string;
    description: string;
    amount: number;      // sempre positivo
    type: 'CREDIT' | 'DEBIT';
    category: string | null;
    bank: 'bradesco';
    external_id: string;
    is_internal_transfer: boolean;
}

// ── Constants ──────────────────────────────────────────────────────────────────

// Linhas que devem ser ignoradas (cabeçalho, rodapé, etc.)
const SKIP_PATTERNS: RegExp[] = [
    /^bradesco\s+celular/i,
    /^data:\s+\d/i,
    /^nome:\s/i,
    /^extrato\s+de:/i,
    /^extrato\s+inexistente/i,
    /^data\s+hist/i,        // linha de cabeçalho da tabela
];

// Regex para valores monetários brasileiros: 1.234,56 ou 123,45
const AMOUNT_RE_GLOBAL = /\d{1,3}(?:\.\d{3})*,\d{2}/g;

// Regex para data no início da linha: DD/MM/YYYY
const DATE_AT_START = /^(\d{2}\/\d{2}\/\d{4})/;

// ── Helpers ────────────────────────────────────────────────────────────────────

function parseBRAmount(str: string): number {
    return parseFloat(str.replace(/\./g, '').replace(',', '.'));
}

function convertDate(dateStr: string): string {
    const [d, m, y] = dateStr.split('/');
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function extractAmounts(line: string): number[] {
    const re = /\d{1,3}(?:\.\d{3})*,\d{2}/g;
    const out: number[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) out.push(parseBRAmount(m[0]));
    return out;
}

function generateId(date: string, amount: number, index: number): string {
    const raw = `bradesco_${date}_${amount.toFixed(2)}_${index}`;
    return `bradesco_${crypto.createHash('md5').update(raw).digest('hex').substring(0, 12)}`;
}

function classify(desc: string): { category: string | null; is_internal_transfer: boolean } {
    const d = desc.toLowerCase();
    if (/transf\s*saldo\s*c\/sal/i.test(d))
        return { category: 'TRANSFERENCIA', is_internal_transfer: true };
    if (d.includes('pix') || d.includes('transferen') || d.includes('transf '))
        return { category: 'TRANSFERENCIA', is_internal_transfer: false };
    if (d.includes('gastos cartao') || d.includes('cartao de credito') || d.includes('cartão'))
        return { category: 'CARTAO_CREDITO', is_internal_transfer: false };
    if (d.includes('tarifa') || d.includes('taxa') || d.includes('anuidade'))
        return { category: 'TARIFA_BANCARIA', is_internal_transfer: false };
    if (d.includes('salario') || d.includes('salário') || d.includes('folha'))
        return { category: 'RECEITA', is_internal_transfer: false };
    return { category: null, is_internal_transfer: false };
}

// ── Public API ─────────────────────────────────────────────────────────────────

export async function parseBradescoPDF(
    buffer: Buffer,
    password?: string,
): Promise<ParsedBradescoTransaction[]> {
    const text = await extractTextFromPDF(buffer, password);
    return parseBradescoText(text).transactions;
}

export async function parseBradescoPDFWithSnapshots(
    buffer: Buffer,
    password?: string,
): Promise<{ transactions: ParsedBradescoTransaction[]; snapshots: BalanceSnapshot[] }> {
    const text = await extractTextFromPDF(buffer, password);
    return parseBradescoText(text);
}

// ── Core parser ────────────────────────────────────────────────────────────────

/**
 * Bradesco Celular PDF format:
 *
 *   Data | Histórico | Docto. | Crédito (R$) | Débito (R$) | Saldo (R$)
 *
 * Cada linha de transação tem a data (pode estar implícita — mesma que a anterior),
 * número de documento (6+ dígitos, sem vírgula) e 2 valores monetários:
 * o valor da transação e o saldo resultante.
 *
 * Para determinar Crédito vs Débito, compara-se saldo anterior + valor ≈ saldo novo.
 *
 * A linha "COD. LANC. 0" marca o saldo de abertura.
 * A linha "Total" marca o saldo de fechamento do período.
 */
function parseBradescoText(text: string): {
    transactions: ParsedBradescoTransaction[];
    snapshots: BalanceSnapshot[];
} {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const transactions: ParsedBradescoTransaction[] = [];
    const snapshots: BalanceSnapshot[] = [];

    let currentDate: string | null = null;
    let prevSaldo: number | null = null;
    let periodEndDate: string | null = null;
    let txIndex = 0;

    // Extrai a data fim do período do cabeçalho
    for (const line of lines) {
        const pm = line.match(/entre.*?(\d{2}\/\d{2}\/\d{4})\s+e\s+(\d{2}\/\d{2}\/\d{4})/i);
        if (pm) {
            periodEndDate = convertDate(pm[2]);
            break;
        }
    }

    let i = 0;
    while (i < lines.length) {
        const line = lines[i];

        // Pula cabeçalho/rodapé
        if (SKIP_PATTERNS.some(re => re.test(line))) { i++; continue; }

        // Linha "Total" → snapshot de saldo final
        if (/^total\b/i.test(line)) {
            const amounts = extractAmounts(line);
            if (amounts.length >= 1 && periodEndDate) {
                const closing = amounts[amounts.length - 1];
                snapshots.push({ date: periodEndDate, balance: closing });
                console.log(`[Bradesco] Snapshot final: ${periodEndDate} → R$ ${closing}`);
            }
            i++; continue;
        }

        // Linha "COD. LANC." → saldo de abertura (snapshot)
        if (/cod\.?\s*lanc/i.test(line)) {
            const amounts = extractAmounts(line);
            const dateMatch = line.match(DATE_AT_START);
            if (amounts.length >= 1) {
                const opening = amounts[amounts.length - 1];
                prevSaldo = opening;
                if (dateMatch) {
                    const snapDate = convertDate(dateMatch[1]);
                    snapshots.push({ date: snapDate, balance: opening });
                    console.log(`[Bradesco] Snapshot abertura: ${snapDate} → R$ ${opening}`);
                }
            }
            i++; continue;
        }

        // Atualiza a data corrente se a linha tiver data
        const dateMatch = line.match(DATE_AT_START);
        if (dateMatch) currentDate = convertDate(dateMatch[1]);

        const amounts = extractAmounts(line);

        // Linha de transação: precisa de pelo menos 2 valores (tx + saldo)
        if (amounts.length >= 2 && currentDate) {
            const saldo = amounts[amounts.length - 1];
            const txAmount = amounts[amounts.length - 2];

            // Determina tipo comparando com saldo anterior
            let type: 'CREDIT' | 'DEBIT' = 'DEBIT';
            if (prevSaldo !== null) {
                const creditCheck = parseFloat((prevSaldo + txAmount).toFixed(2));
                type = Math.abs(creditCheck - saldo) < 0.02 ? 'CREDIT' : 'DEBIT';
            }
            prevSaldo = saldo;

            // Descrição a partir do texto da linha (remove data, docto, valores)
            let descFromLine = line
                .replace(DATE_AT_START, '')
                .replace(/\b\d{6,}\b/g, '')                  // remove número de documento
                .replace(/\d{1,3}(?:\.\d{3})*,\d{2}/g, '')   // remove valores
                .replace(/\s{2,}/g, ' ')
                .trim();

            // Coleta linhas de descrição seguintes (sem valores de transação)
            const descParts: string[] = [];
            if (descFromLine) descParts.push(descFromLine);

            let j = i + 1;
            while (j < lines.length) {
                const next = lines[j];
                const nextAmounts = extractAmounts(next);
                const nextIsSkip  = SKIP_PATTERNS.some(re => re.test(next));
                const nextIsTotal = /^total\b/i.test(next);
                const nextIsLanc  = /cod\.?\s*lanc/i.test(next);
                // Para quando a próxima linha é outra transação ou marcador especial
                if (nextAmounts.length >= 2 || DATE_AT_START.test(next) || nextIsSkip || nextIsTotal || nextIsLanc) break;
                if (next.length > 2) descParts.push(next);
                j++;
            }
            i = j;  // pula as linhas de descrição consumidas

            const description = descParts.join(' ').trim() || 'Sem descrição';
            const cls = classify(description);

            transactions.push({
                date: currentDate,
                month: currentDate.substring(0, 7),
                description,
                amount: txAmount,
                type,
                category: cls.category,
                bank: 'bradesco',
                external_id: generateId(currentDate, txAmount, txIndex++),
                is_internal_transfer: cls.is_internal_transfer,
            });

            continue;
        }

        // Linha sem transação — avança
        i++;
    }

    if (transactions.length === 0) {
        throw new Error('[parse-bradesco] Nenhuma transação encontrada. Verifique se é um extrato Bradesco Celular válido.');
    }

    console.log(`[parse-bradesco] ${transactions.length} transações | ${snapshots.length} snapshots`);

    return {
        transactions: transactions.sort((a, b) => b.date.localeCompare(a.date)),
        snapshots,
    };
}
