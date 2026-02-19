import pdfParse from 'pdf-parse';
import crypto from 'crypto';

export interface ParsedTransaction {
  date: string;              // YYYY-MM-DD
  description: string;
  amount: number;
  type: 'CREDIT' | 'DEBIT';
  time?: string;             // HH:MM:SS
  counterparty_name?: string;
  counterparty_document?: string;
  counterparty_bank?: string; // 'picpay'
  category?: string;
  balance?: number;
  withdrawable_balance?: number;
  external_id: string;
  bank: 'picpay';
  account?: string;
  month: string;             // YYYY-MM
}

const TRANSACTION_CATEGORIES: Record<string, string[]> = {
  'Transferência': [
    'Pix Enviado',
    'Pix Recebido',
    'Recebimento via PIX'
  ],
  'Pagamento': [
    'Pagamento de boleto',
    'Pagamento de fatura',
    'Pagamento a um lojista',
    'Pagamento da Fatura PicPay via Raspa Conta',
    'Pagamento realizado em Recarga de Celular'
  ],
  'Investimento': [
    'Rendimento de Conta de Pagamento',
    'Rendimento de saldo de carteira',
    'Aporte na carteira Cofrinho',
    'Resgate na carteira Cofrinho',
    'Aporte no Cofrinho Pelo Picpay Card'
  ],
  'Cartão': [
    'Compra realizada - PicPay Card',
    'Pagamento de fatura PicPay Card'
  ],
  'Assinaturas': [
    'Cobrança com permissão prévia'
  ]
};

/**
 * Parse PicPay PDF bank statement
 */
export async function parsePicPayPDF(buffer: Buffer): Promise<ParsedTransaction[]> {
  const data = await pdfParse(buffer);
  const text = data.text;

  // Split into lines and cleanup
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);

  const transactions: ParsedTransaction[] = [];

  // State machine for parsing lines
  let currentDate: string | null = null;
  let currentTime: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Pattern 1: Date Line (DD/MM/YYYY)
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(line)) {
      currentDate = convertDate(line);
      continue;
    }

    // Pattern 2: Time Line (HH:MM:SS) - usually follows date
    if (/^\d{2}:\d{2}:\d{2}$/.test(line)) {
      currentTime = line;
      continue;
    }

    // Pattern 3: Transaction Line
    // If we have date and time, this might be a transaction line
    if (currentDate && currentTime) {
      const parsed = parseTransactionLine(line, currentDate, currentTime);
      if (parsed && validateParsedTransaction(parsed)) {
        transactions.push(parsed);
        // Reset time only, keep date as multiple transactions can happen on same day
        // But usually in this PDF format, date/time appear before each transaction
        // However, let's keep current logic. 
        currentTime = null;
      }
    }

    // Pattern 4: Table Row (Single line with Date inside)
    // Sometimes parsing merges lines or format is tabular
    // "01/01/2026 19:42:46 | Pix Enviado | - R$ 20,00 ..."
    const tableRowMatch = line.match(/^(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}:\d{2})\s+(.+)/);
    if (tableRowMatch) {
      const [, dateStr, timeStr, content] = tableRowMatch;
      const date = convertDate(dateStr);
      const time = timeStr;
      const parsed = parseTransactionLine(content, date, time);
      if (parsed && validateParsedTransaction(parsed)) {
        transactions.push(parsed);
      }
    }
  }

  // Sort by datetime descending
  transactions.sort((a, b) => {
    const timeA = a.time || '00:00:00';
    const timeB = b.time || '00:00:00';
    const dtA = new Date(`${a.date}T${timeA}`).getTime();
    const dtB = new Date(`${b.date}T${timeB}`).getTime();
    return dtB - dtA;
  });

  // Log stats
  console.log('=== PicPay Parsing Stats ===');
  console.log(`Parsed: ${transactions.length} transactions`);

  return transactions;
}

function parseTransactionLine(line: string, date: string, time: string): ParsedTransaction | null {
  // Strategy A: Strict Regex for concatenated format
  // Description followed by Amount (R$ ...) followed by optional balances
  const regexA = /^(.*?)(?:(-?\s*R\$\s*[\d.,]+))(?:(R\$\s*[\d.,]+|-))?(?:(R\$\s*[\d.,]+|-))?$/;
  const matchA = line.match(regexA);

  if (matchA) {
    const [, descRaw, amountRaw, balanceRaw, withdrawableRaw] = matchA;
    return buildTransaction(date, time, descRaw, amountRaw, balanceRaw, withdrawableRaw);
  }

  // Strategy B: Split by 'R$' to find amounts
  // Useful if description contains numbers or symbols
  if (line.includes('R$')) {
    const parts = line.split(/(?=-?\s*R\$)/); // Split keeping the delimiter (R$)
    if (parts.length >= 2) {
      const description = parts[0].trim();
      const amountStr = parts[1].trim();
      const balanceStr = parts[2]?.trim();
      const withdrawableStr = parts[3]?.trim();

      return buildTransaction(date, time, description, amountStr, balanceStr, withdrawableStr);
    }
  }

  return null;
}

function buildTransaction(
  date: string,
  time: string,
  descStr: string,
  amountStr: string,
  balanceStr?: string,
  withdrawableStr?: string
): ParsedTransaction {
  const { amount, type } = parseAmount(amountStr);
  const description = descStr.trim();
  const category = inferCategory(description);
  const external_id = generateExternalId({ date, time, amount, description });
  const month = date.substring(0, 7); // YYYY-MM

  const tx: ParsedTransaction = {
    date,
    time,
    description,
    amount,
    type,
    category,
    external_id,
    bank: 'picpay',
    month,
    counterparty_bank: 'picpay'
  };

  if (balanceStr && balanceStr !== '-') {
    tx.balance = parseBrazilianAmount(balanceStr);
  }

  if (withdrawableStr && withdrawableStr !== '-') {
    tx.withdrawable_balance = parseBrazilianAmount(withdrawableStr);
  }

  return tx;
}

function validateParsedTransaction(tx: ParsedTransaction): boolean {
  if (!tx.date || !/^\d{4}-\d{2}-\d{2}$/.test(tx.date)) return false;
  if (isNaN(tx.amount) || tx.amount === 0) return false;
  if (!tx.external_id.startsWith('picpay_')) return false;
  if (!tx.description) return false;
  return true;
}

export function generateExternalId(data: { date: string, time: string, amount: number, description: string }): string {
  const descHash = crypto
    .createHash('md5')
    .update(data.description)
    .digest('hex')
    .substring(0, 8);

  const dateClean = data.date.replace(/-/g, '');
  const timeClean = data.time.replace(/:/g, '');
  const amountClean = data.amount.toFixed(2).replace('.', '');

  // picpay_YYYYMMDD_HHMMSS_AMOUNT_HASH
  return `picpay_${dateClean}_${timeClean}_${amountClean}_${descHash}`;
}

export function parseAmount(valueStr: string): { amount: number; type: 'CREDIT' | 'DEBIT' } {
  const isDebit = valueStr.trim().startsWith('-') || valueStr.includes('- R$');
  const cleanValue = valueStr
    .replace(/-/, '') // Remove minus
    .replace(/R\$/g, '')
    .replace(/\s/g, '')
    .replace(/\./g, '')  // Remove thousands separator
    .replace(',', '.');   // Decimal comma to dot

  let amount = parseFloat(cleanValue);
  if (isNaN(amount)) amount = 0;

  return {
    amount: isDebit ? -Math.abs(amount) : Math.abs(amount),
    type: isDebit ? 'DEBIT' : 'CREDIT'
  };
}

export function parseBrazilianAmount(valueStr: string): number {
  const { amount } = parseAmount(valueStr);
  return Math.abs(amount); // Return absolute value for balances
}

export function convertDate(dateStr: string): string {
  const [day, month, year] = dateStr.split('/');
  return `${year}-${month}-${day}`;
}

export function inferCategory(description: string): string {
  for (const [category, keywords] of Object.entries(TRANSACTION_CATEGORIES)) {
    if (keywords.some(k => description.toLowerCase().includes(k.toLowerCase()))) {
      return category;
    }
  }
  return 'Outros';
}

export function groupByMonth(transactions: ParsedTransaction[]): Record<string, ParsedTransaction[]> {
  return transactions.reduce((acc, tx) => {
    const month = tx.month;
    if (!acc[month]) acc[month] = [];
    acc[month].push(tx);
    return acc;
  }, {} as Record<string, ParsedTransaction[]>);
}
