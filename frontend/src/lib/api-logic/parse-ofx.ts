import crypto from 'crypto';

// ==================== INTERFACES ====================

export interface ParsedOFXTransaction {
    date: string;          // YYYY-MM-DD
    month: string;         // YYYY-MM
    description: string;
    amount: number;        // sempre positivo — o sinal está em `type`
    type: 'CREDIT' | 'DEBIT';
    category: string;
    bank: string;
    memo?: string;
    external_id: string;
}

// ==================== DETECÇÃO DE BANCO ====================

function detectBankFromOFX(content: string): string {
    const c = content.toLowerCase();
    if (c.includes('itau') || c.includes('itaú') || c.includes('0341'))   return 'itau';
    if (c.includes('bradesco') || c.includes('0237'))                      return 'bradesco';
    if (c.includes('santander') || c.includes('0033'))                     return 'santander';
    if (c.includes('banco do brasil') || c.includes('0001'))               return 'bb';
    if (c.includes('caixa econômica') || c.includes('caixa economica') || c.includes('0104')) return 'caixa';
    if (c.includes('banco inter') || c.includes('0077'))                   return 'inter';
    if (c.includes('nubank') || c.includes('nu pagamentos'))               return 'nubank';
    if (c.includes('sicredi'))                                             return 'sicredi';
    if (c.includes('sicoob'))                                              return 'sicoob';
    return 'ofx';
}

// ==================== HELPERS ====================

/**
 * Lê o valor de uma tag OFX — formato: <TAG>valor\n
 * Ignora <TAG> de fechamento (</TAG>)
 */
function getTag(block: string, tag: string): string {
    const match = block.match(new RegExp(`<${tag}>([^<\r\n]+)`, 'i'));
    return match?.[1]?.trim() ?? '';
}

/**
 * Converte data OFX (YYYYMMDDHHMMSS ou YYYYMMDD[±TZ]) para YYYY-MM-DD
 */
function parseOFXDate(raw: string): string {
    // Remove offset de timezone e hora: "20260213120000[-3:BRT]" → "20260213"
    const digits = raw.replace(/[^\d]/g, '').substring(0, 8);
    if (digits.length < 8) return new Date().toISOString().slice(0, 10);
    const year  = digits.slice(0, 4);
    const month = digits.slice(4, 6);
    const day   = digits.slice(6, 8);
    return `${year}-${month}-${day}`;
}

function generateExternalId(fitid: string, date: string, amount: number, bank: string): string {
    if (fitid) {
        // FITID já é único por instituição — prefixar com banco evita colisão cross-bank
        return `${bank}_${fitid}`;
    }
    // Fallback: hash dos campos principais
    const raw = `${bank}_${date}_${amount.toFixed(2)}`;
    return `ofx_${crypto.createHash('md5').update(raw).digest('hex').substring(0, 12)}`;
}

// ==================== PARSER PRINCIPAL ====================

/**
 * Parseia o conteúdo de um arquivo OFX/QFX.
 *
 * OFX é plain-text (SGML-like). Cada transação está entre <STMTTRN>...</STMTTRN>.
 * Funciona tanto no formato antigo (sem XML declaration) quanto no OFX 2.x (XML).
 */
export function parseOFX(content: string): ParsedOFXTransaction[] {
    console.log('[OFX] Iniciando parse...');

    const bank = detectBankFromOFX(content);
    const transactions: ParsedOFXTransaction[] = [];

    // Normalizar quebras de linha
    const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    // Captura cada bloco <STMTTRN>...</STMTTRN> (case-insensitive)
    const blockRegex = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
    const blocks = [...normalized.matchAll(blockRegex)];

    if (blocks.length === 0) {
        console.warn('[OFX] Nenhum bloco <STMTTRN> encontrado. O arquivo pode estar no formato SGML sem fechamento de tags.');

        // Fallback: formato SGML antigo — blocos delimitados por <STMTTRN> sem fechamento
        // Dividimos pelo marcador de abertura e processamos cada segmento
        const sgmlParts = normalized.split(/<STMTTRN>/i).slice(1); // ignora tudo antes do primeiro
        for (const part of sgmlParts) {
            // O bloco vai até <BANKTRANLIST> ou fim do texto ou próximo <STMTTRN>
            const block = part.split(/<\/BANKTRANLIST>|<STMTTRN>/i)[0];
            parseSingleBlock(block, bank, transactions);
        }
    } else {
        for (const match of blocks) {
            parseSingleBlock(match[1], bank, transactions);
        }
    }

    console.log(`[OFX] Transações parseadas: ${transactions.length} (banco: ${bank})`);

    // Ordenar por data, mais recente primeiro
    transactions.sort((a, b) => b.date.localeCompare(a.date));

    return transactions;
}

function parseSingleBlock(
    block: string,
    bank: string,
    out: ParsedOFXTransaction[]
): void {
    try {
        const trntype  = getTag(block, 'TRNTYPE');   // CREDIT | DEBIT | INT | DIV | FEE | SRVCHG | DEP | ATM | POS | XFER | CHECK | PAYMENT | CASH | DIRECTDEP | DIRECTDEBIT | REPEATPMT | OTHER
        const dtposted = getTag(block, 'DTPOSTED');
        const trnamt   = getTag(block, 'TRNAMT');
        const name     = getTag(block, 'NAME');
        const memo     = getTag(block, 'MEMO');
        const fitid    = getTag(block, 'FITID');

        if (!dtposted || !trnamt) return; // bloco inválido — ignorar

        const rawAmount = parseFloat(trnamt.replace(',', '.'));
        if (isNaN(rawAmount)) return;

        const date  = parseOFXDate(dtposted);
        const month = date.substring(0, 7);

        // TRNTYPE="CREDIT" ou valor positivo → crédito
        const isCredit =
            trnamt.trim().startsWith('+') ||
            (!trnamt.trim().startsWith('-') && rawAmount >= 0) ||
            ['CREDIT', 'INT', 'DIV', 'DEP', 'DIRECTDEP'].includes(trntype.toUpperCase());

        const type: 'CREDIT' | 'DEBIT' = isCredit ? 'CREDIT' : 'DEBIT';
        const amount = Math.abs(rawAmount);
        const description = name || memo || 'Sem descrição';

        out.push({
            date,
            month,
            description,
            amount,
            type,
            category: 'Outros',
            bank,
            memo: memo || undefined,
            external_id: generateExternalId(fitid, date, amount, bank),
        });
    } catch (err) {
        console.warn('[OFX] Bloco ignorado por erro:', err);
    }
}
