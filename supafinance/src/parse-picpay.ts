import pdfParse from 'pdf-parse';
import type { ParsedTransaction } from './parse-nubank';

/**
 * Parse PicPay PDF bank statement
 * Format: Date/Time on separate lines, then Description and amounts
 */
export async function parsePicPayPDF(buffer: Buffer): Promise<ParsedTransaction[]> {
  // Extract text from PDF
  const data = await pdfParse(buffer);
  const text = data.text;

  const transactions: ParsedTransaction[] = [];

  // Regex to match transaction blocks
  // Pattern: DD/MM/YYYY\nHH:MM:SS\nDescription(- R$|R$) amount
  const transactionRegex = /(\d{2}\/\d{2}\/\d{4})\n(\d{2}:\d{2}:\d{2})\n(.+?)(- R\$|R\$) ([\d.,]+)/g;

  let match;
  while ((match = transactionRegex.exec(text)) !== null) {
    const [, dateStr, timeStr, description, sign, amountStr] = match;

    try {
      // Convert date from DD/MM/YYYY to YYYY-MM-DD
      const date = convertDate(dateStr);

      // Parse Brazilian amount (R$ 10,00 → 10.00)
      const amount = parseBrazilianAmount(amountStr);

      // Detect transaction type
      const hasNegativeSign = sign.trim() === '- R$';
      const type = detectTransactionType(description.trim(), hasNegativeSign);

      // Generate unique external ID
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
      continue; // Skip invalid transactions
    }
  }

  // Sort by date descending (most recent first)
  transactions.sort((a, b) => b.date.localeCompare(a.date));

  return transactions;
}

/**
 * Parse Brazilian currency format
 * Examples:
 *   "10,00" → 10.00
 *   "1.234,56" → 1234.56
 *   "7,99" → 7.99
 */
function parseBrazilianAmount(valueStr: string): number {
  // Remove R$, spaces, and thousand separators (.)
  let clean = valueStr
    .replace(/R\$/g, '')
    .replace(/\s/g, '')
    .replace(/\./g, ''); // Remove thousand separator

  // Replace decimal comma with period
  clean = clean.replace(',', '.');

  // Parse to float
  const num = parseFloat(clean);

  if (isNaN(num)) {
    throw new Error(`Invalid amount: ${valueStr}`);
  }

  // Round to 2 decimal places
  return Math.round(num * 100) / 100;
}

/**
 * Detect transaction type based on sign and keywords
 */
function detectTransactionType(
  description: string,
  hasNegativeSign: boolean
): 'CREDIT' | 'DEBIT' {
  // If has negative sign, it's definitely a debit
  if (hasNegativeSign) {
    return 'DEBIT';
  }

  // Check keywords in description
  const debitKeywords = ['Enviado', 'Pagamento', 'Cobrança', 'Pago'];
  const creditKeywords = ['Recebido', 'Depósito', 'Entrada'];

  const descLower = description.toLowerCase();

  for (const keyword of debitKeywords) {
    if (descLower.includes(keyword.toLowerCase())) {
      return 'DEBIT';
    }
  }

  for (const keyword of creditKeywords) {
    if (descLower.includes(keyword.toLowerCase())) {
      return 'CREDIT';
    }
  }

  // Default to DEBIT if can't determine
  return 'DEBIT';
}

/**
 * Generate unique external ID
 * Format: picpay_DDMMYYYY_HHMMSS
 * Example: picpay_31012025_232359
 */
function generateExternalId(dateStr: string, timeStr: string): string {
  // Remove separators
  const dateClean = dateStr.replace(/\//g, ''); // 31/01/2025 → 31012025
  const timeClean = timeStr.replace(/:/g, ''); // 23:23:59 → 232359

  return `picpay_${dateClean}_${timeClean}`;
}

/**
 * Convert date from DD/MM/YYYY to YYYY-MM-DD
 */
function convertDate(ddmmyyyy: string): string {
  const [day, month, year] = ddmmyyyy.split('/');
  return `${year}-${month}-${day}`;
}
