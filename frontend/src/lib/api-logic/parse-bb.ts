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
  /^dt\.\s+balancete/i,
  /^ag\.\s+origem/i,
  /^hist[oó]rico/i,
];

function classifyBB(historico: string): {
  type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' | 'INTERNAL_TRANSFER';
  category: string | null;
  is_internal_transfer: boolean;
} {
  const h = historico.toLowerCase().trim();
  if (h.includes('resgate autom') || h.includes('bb-aplic') || h.includes('aplic.aut'))
    return { type: 'INTERNAL_TRANSFER', category: 'INVESTIMENTO', is_internal_transfer: true };
  if (h.includes('transfer') && (h.includes('recebida') || h.includes('recebido')))
    return { type: 'CREDIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
  if (h.includes('fpm'))
    return { type: 'CREDIT', category: 'OUTROS', is_internal_transfer: false };
  if (h.includes('ted') || h.includes('doc'))
    return { type: 'DEBIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
  if (h.includes('darf') || h.includes('impost') || h.includes('rfb'))
    return { type: 'DEBIT', category: 'OUTROS', is_internal_transfer: false };
  if (h.includes('sanepar') || h.includes('conta agua') || h.includes('conta água'))
    return { type: 'DEBIT', category: 'MORADIA', is_internal_transfer: false };
  if (h.includes('copel') || h.includes('conta luz') || h.includes('energia'))
    return { type: 'DEBIT', category: 'MORADIA', is_internal_transfer: false };
  if (h.includes('pagto conta tel') || h.includes('telefone'))
    return { type: 'DEBIT', category: 'ASSINATURA', is_internal_transfer: false };
  if (h.includes('tar doc') || h.includes('tarifa') || h.includes('taxa'))
    return { type: 'DEBIT', category: 'TARIFA_BANCARIA', is_internal_transfer: false };
  if (h.includes('pagamento de boleto') || h.includes('pgto boleto') || h.includes('pagto boleto'))
    return { type: 'DEBIT', category: 'OUTROS', is_internal_transfer: false };
  if (h.includes('pix recebido'))
    return { type: 'CREDIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
  if (h.includes('pix enviado') || h.includes('pix realizado'))
    return { type: 'DEBIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
  return { type: 'DEBIT', category: null, is_internal_transfer: false };
}

function parseBBValueCell(cell: string): { amount: number; suffix: 'C' | 'D' } | null {
  const AMOUNT_RE = /(\d{1,3}(?:\.\d{3})*,\d{2})\s+([CD])/g;
  const matches: Array<{ raw: string; suffix: 'C' | 'D' }> = [];
  let m: RegExpExecArray | null;
  while ((m = AMOUNT_RE.exec(cell)) !== null) {
    matches.push({ raw: m[1], suffix: m[2] as 'C' | 'D' });
  }
  if (matches.length === 0) return null;
  const { raw, suffix } = matches[0];
  const numStr = raw.replace(/\./g, '').replace(',', '.');
  const amount = parseFloat(numStr);
  if (isNaN(amount)) return null;
  return { amount: Math.round(amount * 100) / 100, suffix };
}

function convertDate(dateStr: string): string {
  const [day, month, year] = dateStr.trim().split('/');
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

function generateExternalId(date: string, documento: string, historico: string, amount: number, lineIndex: number): string {
  const dateClean = date.replace(/-/g, '');
  const docClean = documento.replace(/[.\s]/g, '');
  if (docClean && docClean !== '0000' && docClean !== '000000000' && docClean !== '0')
    return `bb_${dateClean}_${docClean}_${lineIndex}`;
  const raw = `${date}_${historico.trim()}_${amount.toFixed(2)}_${lineIndex}`;
  const hash = crypto.createHash('md5').update(raw).digest('hex').substring(0, 12);
  return `bb_${dateClean}_${hash}`;
}

function isComplementLine(line: string): boolean {
  if (/^\d{2}\/\d{2}/.test(line)) return false;
  if (SKIP_PATTERNS.some(re => re.test(line))) return false;
  if (line.length > 80) return false;
  return true;
}

export async function parseBBPDF(buffer: Buffer): Promise<ParsedTransaction[]> {
  let parser: any = null;
  let text: string;
  try {
    // pdf-parse v2: class API (dynamic import — safe for serverless)
    const pdfMod = await import('pdf-parse');
    const PDFParse = (pdfMod as any).PDFParse || (pdfMod as any).default || pdfMod;
    parser = new PDFParse({ data: buffer });
    const data = await parser.getText();
    text = data.text;
    await parser.destroy();
  } catch {
    // pdf-parse v1: function API fallback
    const pdfMod = await import('pdf-parse');
    const pdfParse = (pdfMod as any).default || pdfMod;
    const data = await pdfParse(buffer);
    text = data.text;
  }

  const isBB = text.includes('Extrato de Conta Corrente') ||
    text.includes('Ag. origem') ||
    text.includes('Banco do Brasil');

  if (!isBB)
    throw new Error('[parse-bb] Arquivo não reconhecido como extrato do Banco do Brasil.');

  const rawLines = text.split('\n').map((l: string) => l.trim()).filter((l: string) => l.length > 0);
  const transactions: ParsedTransaction[] = [];
  const errors: string[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (SKIP_PATTERNS.some(re => re.test(line))) continue;

    const dateMatch = line.match(/^(\d{2}\/\d{2}(?:\/\d{4})?)/);
    if (!dateMatch) continue;

    try {
      let rowText = line;
      let complementLine: string | null = null;

      if (i + 1 < rawLines.length && isComplementLine(rawLines[i + 1])) {
        if (!parseBBValueCell(rawLines[i + 1])) {
          complementLine = rawLines[i + 1];
          i++;
        }
      }

      const fullDateMatch = rowText.match(/(\d{2}\/\d{2}\/\d{4})/);
      if (!fullDateMatch) continue;
      const date = convertDate(fullDateMatch[1]);

      const valueResult = parseBBValueCell(rowText);
      if (!valueResult) {
        errors.push(`[BB] Valor não encontrado: ${rowText.substring(0, 80)}`);
        continue;
      }

      const { amount, suffix } = valueResult;
      const docMatch = rowText.match(/\b(\d{5,})\b(?=.*[\d.,]+\s+[CD])/);
      const documento = docMatch ? docMatch[1] : '0';

      let historico = rowText
        .replace(/^\d{2}\/\d{2}(?:\/\d{4})?/, '')
        .replace(/\d{2}\/\d{2}(?:\/\d{4})?/, '')
        .replace(/\b\d{4,}\b/g, '')
        .replace(/[\d.]+,\d{2}\s+[CD](\s+[\d.]+,\d{2}\s+[CD])?/, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

      // Skip saldo/summary lines that happen to start with a date
      if (SKIP_PATTERNS.some(re => re.test(historico)) || historico.length < 3 || amount === 0) continue;

      const fullDescription = complementLine ? `${historico} - ${complementLine.trim()}` : historico;
      const classification = classifyBB(historico);

      let type = classification.type;
      if (type !== 'INTERNAL_TRANSFER') type = suffix === 'C' ? 'CREDIT' : 'DEBIT';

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
        external_id: generateExternalId(date, documento, historico, amount, i),
        bank: 'bb',
        month: date.substring(0, 7),
        is_internal_transfer: classification.is_internal_transfer,
      });
    } catch (err: any) {
      errors.push(`[BB] Linha ignorada (${i}): ${err.message}`);
    }
  }

  if (errors.length > 0) errors.forEach(e => console.warn(e));

  if (transactions.length === 0)
    throw new Error('[parse-bb] Nenhuma transação encontrada. Verifique se é um extrato BB válido.');

  console.log(`[parse-bb] ${transactions.length} transações parseadas | ${errors.length} erros`);
  return transactions.sort((a, b) => (a.date > b.date ? -1 : 1));
}
