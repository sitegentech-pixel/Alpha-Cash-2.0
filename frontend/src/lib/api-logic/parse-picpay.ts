import crypto from 'crypto';
import { extractTextFromPDF } from './pdf-extract';

// ==================== INTERFACES ====================

export interface ParsedTransaction {
    date: string;              // YYYY-MM-DD
    time: string;              // HH:MM:SS
    description: string;       // Descrição completa
    amount: number;            // Valor numérico (negativo para débito)
    type: 'CREDIT' | 'DEBIT';
    balance?: number;          // Saldo após transação
    withdrawable_balance?: number; // Saldo sacável
    category?: string;         // Categoria inferida
    external_id: string;       // ID único anti-duplicata
    bank: 'picpay';
    account?: string;
    month: string;             // YYYY-MM para agrupamento
    payment_method?: string;   // Forma de pagamento (novo formato)
}

// ==================== FUNÇÕES AUXILIARES ====================

function generateExternalId(transaction: {
    date: string;
    time: string;
    amount: number;
    description: string;
}): string {
    const descHash = crypto
        .createHash('md5')
        .update(transaction.description)
        .digest('hex')
        .substring(0, 8);

    const dateStr = transaction.date.replace(/-/g, '');
    const timeStr = transaction.time.replace(/:/g, '');

    return `picpay_${dateStr}_${timeStr}_${transaction.amount}_${descHash}`;
}

/**
 * Parse valor monetário brasileiro — suporta sinal − (U+2212) e + além do - comum
 */
function parseAmount(valueStr: string): { amount: number; type: 'CREDIT' | 'DEBIT' } {
    // Normalizar sinal unicode menos (−, U+2212) para hífen comum
    const normalized = valueStr.replace(/−/g, '-').replace(/\+/g, '');

    const cleanValue = normalized
        .replace(/R\$/g, '')
        .replace(/\s/g, '')
        .replace(/\./g, '')   // Separador de milhares
        .replace(',', '.');   // Vírgula decimal → ponto

    const isDebit = normalized.trim().startsWith('-');
    const amount = parseFloat(cleanValue);

    if (isNaN(amount)) {
        console.warn('[PicPay] Falha ao parsear valor:', valueStr);
        return { amount: 0, type: 'DEBIT' };
    }

    return {
        amount: isDebit ? -Math.abs(amount) : Math.abs(amount),
        type: isDebit ? 'DEBIT' : 'CREDIT'
    };
}

/**
 * Parse data DD/MM/YYYY + hora HH:MM:SS (formato antigo)
 */
function parseDateTime(dateStr: string, timeStr: string): {
    date: string;
    time: string;
    month: string;
} {
    const [day, month, year] = dateStr.split('/');
    const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;

    return {
        date: isoDate,
        time: timeStr,
        month: `${year}-${month.padStart(2, '0')}`
    };
}

function inferCategory(description: string): string {
    const categoryMap: Record<string, string[]> = {
        'Transferência': ['Pix Enviado', 'Pix Recebido', 'Recebimento via PIX'],
        'Pagamento': ['Pagamento de boleto', 'Pagamento de fatura', 'Pagamento a um lojista', 'Pagamento realizado em Recarga'],
        'Investimento': ['Rendimento', 'Aporte na carteira', 'Resgate na carteira', 'Aporte no Cofrinho'],
        'Cartão': ['Compra realizada', 'PicPay Card'],
        'Assinaturas': ['Cobrança com permissão prévia']
    };

    for (const [category, keywords] of Object.entries(categoryMap)) {
        if (keywords.some(keyword => description.includes(keyword))) {
            return category;
        }
    }

    return 'Outros';
}

// ==================== DETECÇÃO DE FORMATO ====================

/**
 * Detecta o formato do extrato PicPay pelo texto extraído do PDF.
 *
 * Formato NOVO: contém "Saldo ao final do dia" (cabeçalho por grupo de dia).
 *   Valores: −R$ 600,00 / +R$ 600,00 | Data vem do cabeçalho "DD de mês YYYY"
 *
 * Formato ANTIGO: contém "Descrição das Movimentações" / "Saldo Sacável".
 *   Valores: "- R$ 20,00" (débito) / "R$ 20,00" (crédito) | Data: "DD/MM/YYYY"
 */
function detectFormat(text: string): 'old' | 'new' {
    if (text.includes('Saldo ao final do dia')) return 'new';
    // Marcadores do formato antigo como confirmação (fallback é 'old')
    // Ex: "Descrição das Movimentações", "Saldo Sacável", "MOVIMENTAÇÕES"
    return 'old';
}

// ==================== PARSER FORMATO ANTIGO ====================

function parseOldFormat(lines: string[]): ParsedTransaction[] {
    const transactions: ParsedTransaction[] = [];
    let i = 0;

    const datePattern = /^\d{2}\/\d{2}\/\d{4}$/;

    while (i < lines.length) {
        const line = lines[i];

        if (datePattern.test(line)) {
            const dateStr = line;

            if (i + 1 < lines.length) {
                const dataLine = lines[i + 1];
                const timeMatch = dataLine.match(/^(\d{2}:\d{2}:\d{2})\s+(.+)/);

                if (timeMatch) {
                    const timeStr = timeMatch[1];
                    const content = timeMatch[2];

                    const moneyRegex = /(?:-\s)?R\$\s*[\d.,]+/g;
                    const matches = content.match(moneyRegex);

                    if (matches && matches.length >= 1) {
                        const firstMoneyIndex = content.indexOf(matches[0]);
                        const description = content.substring(0, firstMoneyIndex).trim();

                        if (description.length > 0) {
                            const { amount, type } = parseAmount(matches[0]);
                            const { date, time, month } = parseDateTime(dateStr, timeStr);

                            let balance: number | undefined;
                            if (matches[1]) {
                                balance = parseAmount(matches[1]).amount;
                            }

                            const transaction: ParsedTransaction = {
                                date,
                                time,
                                description: description.replace(/ -$/, ''),
                                amount,
                                type,
                                balance,
                                category: inferCategory(description),
                                external_id: '',
                                bank: 'picpay',
                                month
                            };

                            transaction.external_id = generateExternalId(transaction);
                            transactions.push(transaction);
                        }
                    }

                    i += 2;
                    continue;
                }
            }
        }
        i++;
    }

    return transactions;
}

// ==================== PARSER FORMATO NOVO ====================

const MONTH_PT: Record<string, string> = {
    'janeiro': '01', 'fevereiro': '02', 'março': '03', 'abril': '04',
    'maio': '05', 'junho': '06', 'julho': '07', 'agosto': '08',
    'setembro': '09', 'outubro': '10', 'novembro': '11', 'dezembro': '12'
};

/**
 * Converte "13 de fevereiro 2026" → "2026-02-13" (ou null se inválido)
 */
function parseDayHeader(line: string): string | null {
    const match = line.match(/(\d{1,2})\s+de\s+(\w+)\s+(\d{4})/i);
    if (!match) return null;
    const day = match[1].padStart(2, '0');
    const month = MONTH_PT[match[2].toLowerCase()];
    const year = match[3];
    if (!month) return null;
    return `${year}-${month}-${day}`;
}

function parseNewFormat(lines: string[]): ParsedTransaction[] {
    const transactions: ParsedTransaction[] = [];

    // Padrões de linha que devem ser ignorados
    const SKIP = [
        /^Hora\b/,
        /^Saldo ao final do dia/,
        /^Documento emitido em/,
        /^Per[ií]odo/,
        /^Extrato de conta/,
        /^CPF:/,
        /^Saldo final do per[ií]odo/,
        /^\d{1,2}\/\d{2}\/\d{4}\s+às/,  // "01/03/2026 às 11:49"
    ];

    // Detecta qualquer linha de transação (HH:MM + descrição)
    const TX_LINE = /^(\d{2}:\d{2})\s+(\S.*)/;
    const DAY_HEADER = /\d{1,2}\s+de\s+\w+\s+\d{4}/i;
    const MONEY = /([+\u2212\-]\s*R\$\s*[\d.,]+)/;

    let currentDate: string | null = null;
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        // Detectar cabeçalho de dia
        const dateStr = parseDayHeader(line);
        if (dateStr) {
            currentDate = dateStr;
            i++;
            continue;
        }

        // Pular linhas de ruído
        if (SKIP.some(p => p.test(line))) {
            i++;
            continue;
        }

        // Detectar linha de transação: HH:MM + conteúdo
        const txMatch = line.match(TX_LINE);
        if (txMatch && currentDate) {
            const time = txMatch[1] + ':00';
            const txType = txMatch[2]; // descrição completa do tipo
            let content = txType;

            // Coletar linhas de continuação
            let j = i + 1;
            while (j < lines.length) {
                const next = lines[j];
                if (TX_LINE.test(next) || DAY_HEADER.test(next) || SKIP.some(p => p.test(next))) {
                    break;
                }
                content += ' ' + next;
                j++;
            }

            // Extrair valor monetário
            const moneyMatch = content.match(MONEY);
            const valueStr = moneyMatch ? moneyMatch[1] : '';
            let { amount } = valueStr ? parseAmount(valueStr) : { amount: 0 };

            if (amount === 0) {
                // Linha sem valor monetário — não é transação
                i++;
                continue;
            }

            // Tipo: palavras-chave no conteúdo ou sinal do valor
            const lowerContent = content.toLowerCase();
            const isRecebido = lowerContent.includes('recebido') || lowerContent.includes('rendimento') || lowerContent.includes('resgate');
            const type: 'CREDIT' | 'DEBIT' = (isRecebido || amount > 0) ? 'CREDIT' : 'DEBIT';
            if (type === 'DEBIT' && amount > 0) amount = -amount;
            if (type === 'CREDIT' && amount < 0) amount = Math.abs(amount);

            // Inferir categoria pelo tipo de transação
            const category = inferCategory(txType);

            // Extrair forma de pagamento
            const paymentMethod = content.includes('Com saldo') ? 'Com saldo' : undefined;

            // Descrição: remover valor monetário e forma de pagamento
            const description = content
                .replace(MONEY, '')
                .replace(/\bCom saldo\b/gi, '')
                .replace(/\s+/g, ' ')
                .trim();

            const month = currentDate.substring(0, 7);

            const transaction: ParsedTransaction = {
                date: currentDate,
                time,
                description,
                amount,
                type,
                category,
                external_id: '',
                bank: 'picpay',
                month,
                ...(paymentMethod ? { payment_method: paymentMethod } : {})
            };

            transaction.external_id = generateExternalId(transaction);
            transactions.push(transaction);

            i = j;
            continue;
        }

        i++;
    }

    return transactions;
}

// ==================== PARSER PRINCIPAL ====================

export async function parsePicPayPDF(pdfBuffer: Buffer): Promise<ParsedTransaction[]> {
    console.log('[PicPay] Iniciando parse do PDF...');

    try {
        const text = await extractTextFromPDF(pdfBuffer);

        const format = detectFormat(text);
        console.log(`[PicPay] Formato detectado: ${format}`);

        const lines = text
            .split('\n')
            .map((line: string) => line.trim())
            .filter((line: string) => line.length > 0);

        console.log(`[PicPay] Linhas extraídas: ${lines.length}`);

        let transactions: ParsedTransaction[];

        if (format === 'new') {
            transactions = parseNewFormat(lines);
        } else if (format === 'old') {
            transactions = parseOldFormat(lines);
        } else {
            console.error('[PicPay] Formato de extrato não reconhecido. Nenhuma transação extraída.');
            return [];
        }

        console.log(`[PicPay] Transações parseadas: ${transactions.length}`);

        // Ordenar por data/hora (mais recente primeiro)
        transactions.sort((a, b) => {
            const dtA = new Date(`${a.date}T${a.time}`).getTime();
            const dtB = new Date(`${b.date}T${b.time}`).getTime();
            return dtB - dtA;
        });

        return transactions;

    } catch (error) {
        console.error('[PicPay] Erro ao parsear PDF:', error);
        throw new Error(`Failed to parse PicPay PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

// ==================== UTILITÁRIOS EXPORTADOS ====================

export function groupByMonth(transactions: ParsedTransaction[]): Record<string, ParsedTransaction[]> {
    return transactions.reduce((acc, transaction) => {
        const month = transaction.month;
        if (!acc[month]) acc[month] = [];
        acc[month].push(transaction);
        return acc;
    }, {} as Record<string, ParsedTransaction[]>);
}

export function validateTransaction(transaction: ParsedTransaction): boolean {
    if (!transaction.date || !transaction.time || !transaction.description) {
        console.error('[PicPay] Campos obrigatórios ausentes:', transaction);
        return false;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(transaction.date)) {
        console.error('[PicPay] Formato de data inválido:', transaction.date);
        return false;
    }

    if (isNaN(transaction.amount) || transaction.amount === 0) {
        console.error('[PicPay] Valor inválido:', transaction.amount);
        return false;
    }

    return true;
}

export default {
    parsePicPayPDF,
    groupByMonth,
    validateTransaction,
    generateExternalId
};
