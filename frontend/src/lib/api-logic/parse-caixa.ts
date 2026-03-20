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

function classifyCaixa(historico: string): {
  type: 'CREDIT' | 'DEBIT' | 'INTERNAL_TRANSFER';
  category: string | null;
  is_internal_transfer: boolean;
} {
  const h = historico.toUpperCase().replace(/\s+/g, ' ').trim();
  if (h.includes('PIX RECEBIDO'))
    return { type: 'CREDIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
  if (h.includes('PIX ENVIADO') || h.includes('PIX REALIZADO'))
    return { type: 'DEBIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
  if (h.includes('DEBITO PRESTACAO HAB') || h.includes('DÉBITO PRESTAÇÃO HAB'))
    return { type: 'DEBIT', category: 'MORADIA', is_internal_transfer: false };
  if (h.includes('FGTS'))
    return { type: 'CREDIT', category: 'OUTROS', is_internal_transfer: false };
  if (h.includes('POUPAN') || h.includes('POUPANÇA'))
    return { type: 'INTERNAL_TRANSFER', category: 'INVESTIMENTO', is_internal_transfer: true };
  if (h.includes('SAQUE'))
    return { type: 'DEBIT', category: 'SAQUE', is_internal_transfer: false };
  if (h.includes('TED') || h.includes('DOC') || h.includes('TRANSFER'))
    return { type: 'DEBIT', category: 'TRANSFERENCIA', is_internal_transfer: false };
  if (h.includes('TARIFAS') || h.includes('TARIFA'))
    return { type: 'DEBIT', category: 'TARIFA_BANCARIA', is_internal_transfer: false };
  if (h.includes('SALARIO') || h.includes('SALÁRIO') || h.includes('FOLHA'))
    return { type: 'CREDIT', category: 'SALARIO', is_internal_transfer: false };
  return { type: 'DEBIT', category: null, is_internal_transfer: false };
}

function parseCaixaAmount(str: string): { amount: number; suffix: 'C' | 'D' } | null {
  const match = str.trim().match(/^([\d.]+,\d{2})\s*([CD])$/);
  if (!match) return null;
  const numStr = match[1].replace(/\./g, '').replace(',', '.');
  const amount = parseFloat(numStr);
  if (isNaN(amount)) return null;
  return { amount: Math.round(amount * 100) / 100, suffix: match[2] as 'C' | 'D' };
}

function parseCaixaDateTime(str: string): { date: string; time: string } | null {
  const match = str.match(/(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2}:\d{2}:\d{2})/);
  if (!match) return null;
  return { date: `${match[3]}-${match[2]}-${match[1]}`, time: match[4] };
}

function extractVisibleDocument(masked: string | null): string | null {
  if (!masked) return null;
  const digits = masked.replace(/[*.\-/\s]/g, '').replace(/\D/g, '');
  return digits.length > 0 ? digits : null;
}

function generateExternalId(date: string, time: string | null, nrDoc: string, historico: string, amount: number): string {
  const dateClean = date.replace(/-/g, '');
  const docClean = nrDoc.replace(/\D/g, '');
  if (docClean && docClean !== '000000' && docClean !== '0')
    return `caixa_${dateClean}_${docClean}`;
  const raw = `${date}_${time ?? ''}_${historico.trim()}_${amount.toFixed(2)}`;
  const hash = crypto.createHash('md5').update(raw).digest('hex').substring(0, 12);
  return `caixa_${dateClean}_${hash}`;
}

export async function parseCaixaPDF(buffer: Buffer): Promise<ParsedTransaction[]> {
  let text: string;
  let parser: any = null;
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

  const isCaixa =
    text.includes('Extrato por período') ||
    text.includes('CAIXA ECONOMICA FEDERAL') ||
    (text.toUpperCase().includes('CAIXA') && text.includes('Histórico/Complemento'));

  if (!isCaixa)
    throw new Error('[parse-caixa] Arquivo não reconhecido como extrato da Caixa Econômica Federal.');

  const rawLines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const transactions: ParsedTransaction[] = [];
  const errors: string[] = [];

  let i = 0;
  while (i < rawLines.length) {
    const line = rawLines[i];

    if (SKIP_PATTERNS.some(re => re.test(line))) { i++; continue; }

    const dtResult = parseCaixaDateTime(line);
    if (!dtResult) { i++; continue; }

    const { date, time } = dtResult;
    i++;

    try {
      const fields: string[] = [];
      while (i < rawLines.length) {
        const next = rawLines[i];
        if (parseCaixaDateTime(next)) break;
        if (/^saldo\s+dia/i.test(next)) break;
        if (SKIP_PATTERNS.some(re => re.test(next))) { i++; continue; }
        fields.push(next);
        i++;
      }

      if (fields.length < 2) {
        errors.push(`[CAIXA] Campos insuficientes em ${date} ${time}`);
        continue;
      }

      const nrDoc = fields[0] ?? '000000';
      const historico = fields[1] ?? '';

      let amountResult: { amount: number; suffix: 'C' | 'D' } | null = null;
      let amountIdx = -1;
      for (let j = fields.length - 1; j >= 2; j--) {
        amountResult = parseCaixaAmount(fields[j]);
        if (amountResult) { amountIdx = j; break; }
      }

      let favorecido: string | null = null;
      let docMasked: string | null = null;

      if (amountIdx > 2) {
        const extras = fields.slice(2, amountIdx);
        for (const f of extras) {
          if (/\*{2,}/.test(f) || /^\*{0,3}[\d./*-]+\*{0,3}$/.test(f)) docMasked = f;
          else favorecido = f;
        }
      }

      if (!amountResult) {
        errors.push(`[CAIXA] Valor não encontrado em ${date} ${time}: ${fields.join(' | ')}`);
        continue;
      }

      const { amount, suffix } = amountResult;
      const classification = classifyCaixa(historico);

      let type = classification.type;
      if (type !== 'INTERNAL_TRANSFER') type = suffix === 'C' ? 'CREDIT' : 'DEBIT';

      transactions.push({
        date,
        time,
        description: historico.trim(),
        amount,
        type,
        counterparty_name: favorecido?.trim() ?? null,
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

  if (errors.length > 0) errors.forEach(e => console.warn(e));

  if (transactions.length === 0)
    throw new Error('[parse-caixa] Nenhuma transação encontrada. Verifique se é um extrato CAIXA válido.');

  console.log(`[parse-caixa] ${transactions.length} transações parseadas | ${errors.length} erros`);

  return transactions.sort((a, b) => {
    const dtA = `${a.date}T${a.time ?? '00:00:00'}`;
    const dtB = `${b.date}T${b.time ?? '00:00:00'}`;
    return dtA > dtB ? -1 : 1;
  });
}
