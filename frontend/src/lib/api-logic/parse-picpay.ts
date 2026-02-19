import crypto from 'crypto';
import { createRequire } from 'module';

// ✅ CORREÇÃO: Import correto do pdf-parse v2 para Next.js
// O pdf-parse v2 exporta { PDFParse }
let PDFParse: any;

const require = createRequire(import.meta.url);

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
}

// ==================== FUNÇÕES AUXILIARES ====================

/**
 * Gera ID único para evitar duplicatas
 */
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
 * Parse valor monetário brasileiro
 */
function parseAmount(valueStr: string): { amount: number; type: 'CREDIT' | 'DEBIT' } {
    // Remover "R$", espaços e normalizar
    const cleanValue = valueStr
        .replace(/R\$/g, '')
        .replace(/\s/g, '')
        .replace(/\./g, '')  // Remover separador de milhares
        .replace(',', '.');   // Converter vírgula decimal

    const isDebit = valueStr.trim().startsWith('-');
    const amount = parseFloat(cleanValue);

    if (isNaN(amount)) {
        console.warn('Failed to parse amount:', valueStr);
        return { amount: 0, type: 'DEBIT' };
    }

    return {
        amount: isDebit ? -Math.abs(amount) : Math.abs(amount),
        type: isDebit ? 'DEBIT' : 'CREDIT'
    };
}

/**
 * Parse data e hora
 */
function parseDateTime(dateStr: string, timeStr: string): {
    date: string;
    time: string;
    month: string;
} {
    // dateStr: DD/MM/YYYY
    // timeStr: HH:MM:SS
    const [day, month, year] = dateStr.split('/');
    const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;

    return {
        date: isoDate,
        time: timeStr,
        month: `${year}-${month.padStart(2, '0')}`
    };
}

/**
 * Inferir categoria da descrição
 */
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

// ==================== PARSER PRINCIPAL ====================

/**
 * Parse PDF do PicPay
 */
export async function parsePicPayPDF(pdfBuffer: Buffer): Promise<ParsedTransaction[]> {
    console.log('Starting PicPay PDF parsing...');

    if (!PDFParse) {
        try {
            // Import the Node.js specific version to avoid DOMMatrix/canvas errors
            const lib = require('pdf-parse/node');
            if (lib.PDFParse) {
                PDFParse = lib.PDFParse;
            } else {
                console.error('Unexpected pdf-parse export structure:', Object.keys(lib));
                throw new Error('PDFParse class not found in package');
            }
        } catch (error) {
            console.error('Failed to load pdf-parse:', error);
            throw new Error('Could not load pdf-parse library');
        }
    }

    let parser: any = null;
    try {
        console.log('Using pdf-parse v2...');
        parser = new PDFParse({ data: pdfBuffer });
        const data = await parser.getText();
        const text = data.text;

        await parser.destroy(); // Important cleanup

        const lines = text.split('\n').map((line: string) => line.trim()).filter((line: string) => line.length > 0);

        console.log(`Extracted ${lines.length} lines from PDF`);

        const transactions: ParsedTransaction[] = [];
        let i = 0;

        // Padrões de regex
        const datePattern = /^\d{2}\/\d{2}\/\d{4}$/;
        const timePattern = /^\d{2}:\d{2}:\d{2}$/;

        while (i < lines.length) {
            const line = lines[i];

            // Procurar por data (Ex: 01/01/2026)
            if (datePattern.test(line)) {
                const dateStr = line;

                // Próxima linha deve conter Hora + Descrição + Valores
                // Ex: "19:42:46 Pix Enviado - R$ 20,00 R$ 369,28 R$ 369,28"
                if (i + 1 < lines.length) {
                    const dataLine = lines[i + 1];

                    // Checa se começa com horário
                    const timeMatch = dataLine.match(/^(\d{2}:\d{2}:\d{2})\s+(.+)/);

                    if (timeMatch) {
                        const timeStr = timeMatch[1];
                        const content = timeMatch[2]; // "Pix Enviado - R$ 20,00 R$ 369,28 R$ 369,28"

                        // Encontrar valores monetários
                        // Captura "- R$ 10,00" ou "R$ 10,00"
                        const moneyRegex = /(?:-\s)?R\$\s*[\d.,]+/g;
                        const matches = content.match(moneyRegex);

                        if (matches && matches.length >= 1) {
                            // A descrição é tudo antes do primeiro match de dinheiro
                            const firstMoneyIndex = content.indexOf(matches[0]);
                            const description = content.substring(0, firstMoneyIndex).trim();

                            // O resto pode ser traços "-" indicando sem saldo
                            // Mas já temos o que importa

                            if (description.length > 0) {
                                // Parse valor
                                // Se tiver "- R$ ...", é débito
                                const { amount, type } = parseAmount(matches[0]);

                                // Parse data/hora
                                const { date, time, month } = parseDateTime(dateStr, timeStr);

                                // Parse saldos
                                let balance: number | undefined;

                                if (matches[1]) {
                                    balance = parseAmount(matches[1]).amount;
                                }

                                const transaction: ParsedTransaction = {
                                    date,
                                    time,
                                    description: description.replace(/ -$/, ''), // Remove traço final se houver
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

                        i += 2; // Pula Data e DataLine
                        continue;
                    }
                }
            }
            i++;
        }

        console.log(`Successfully parsed ${transactions.length} transactions`);

        // Ordenar por data/hora (mais recente primeiro)
        transactions.sort((a, b) => {
            const dateTimeA = new Date(`${a.date}T${a.time}`);
            const dateTimeB = new Date(`${b.date}T${b.time}`);
            return dateTimeB.getTime() - dateTimeA.getTime();
        });

        return transactions;

    } catch (error) {
        console.error('Error parsing PicPay PDF:', error);
        throw new Error(`Failed to parse PicPay PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

/**
 * Agrupar transações por mês
 */
export function groupByMonth(transactions: ParsedTransaction[]): Record<string, ParsedTransaction[]> {
    return transactions.reduce((acc, transaction) => {
        const month = transaction.month;
        if (!acc[month]) {
            acc[month] = [];
        }
        acc[month].push(transaction);
        return acc;
    }, {} as Record<string, ParsedTransaction[]>);
}

/**
 * Validar transação parseada
 */
export function validateTransaction(transaction: ParsedTransaction): boolean {
    if (!transaction.date || !transaction.time || !transaction.description) {
        console.error('Missing required fields:', transaction);
        return false;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(transaction.date)) {
        console.error('Invalid date format:', transaction.date);
        return false;
    }

    if (isNaN(transaction.amount) || transaction.amount === 0) {
        console.error('Invalid amount:', transaction.amount);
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
