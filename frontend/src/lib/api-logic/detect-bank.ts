export type SupportedBank =
  | 'nubank' | 'picpay' | 'pluxee' | 'inter'
  | 'bb' | 'caixa' | 'ofx'
  | 'itau' | 'bradesco' | 'santander' | 'sicredi' | 'sicoob'
  | 'unknown'

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacritics
    .replace(/\s+/g, ' ')            // collapse whitespace
}

/**
 * Detecta o banco a partir do texto extraído de um PDF ou CSV.
 *
 * Texto é normalizado (NFD, sem acentos, lowercase) antes de comparar,
 * para tolerar variações de encoding entre ambientes (localhost vs Vercel).
 */
export function detectBank(rawText: string): SupportedBank {
  const t = normalizeText(rawText)

  // ── CSV: Nubank ──────────────────────────────────────────────────────────
  // Cabeçalho típico: Data,Valor,Identificador,Descrição  (vírgula, sem ponto-e-vírgula)
  const head = normalizeText(rawText.substring(0, 300))
  if (
    /^"?data"?,"?valor"?/im.test(rawText.substring(0, 300)) &&
    head.includes('descricao') &&
    !head.includes(';')
  ) return 'nubank'

  // ── CSV: Inter ───────────────────────────────────────────────────────────
  // Cabeçalho: Data Lançamento;Histórico;Descrição;Valor;Saldo  (ponto-e-vírgula)
  if (
    t.includes('data lancamento') ||
    (t.includes('historico') && t.includes('saldo') && rawText.includes(';'))
  ) return 'inter'

  // ── PDF: PicPay ──────────────────────────────────────────────────────────
  if (t.includes('picpay') || t.includes('22.896.431') || t.includes('22896431'))
    return 'picpay'

  // ── PDF: Nubank ──────────────────────────────────────────────────────────
  if (t.includes('nu pagamentos') || t.includes('nubank') || t.includes('roxinho'))
    return 'nubank'

  // ── PDF: Pluxee / Sodexo ─────────────────────────────────────────────────
  if (t.includes('pluxee') || t.includes('sodexo') || t.includes('multibeneficio') || t.includes('multibenef'))
    return 'pluxee'

  // ── PDF: Inter ───────────────────────────────────────────────────────────
  if (t.includes('banco inter') || t.includes('00.416.968') || t.includes('bancointer'))
    return 'inter'

  // ── PDF: Banco do Brasil ─────────────────────────────────────────────────
  if (
    t.includes('banco do brasil') ||
    t.includes('00.000.000/0001-91') ||
    t.includes('ag. origem') ||
    t.includes('extrato de conta corrente')
  ) return 'bb'

  // ── PDF: Caixa Econômica Federal ─────────────────────────────────────────
  if (
    t.includes('caixa economica') ||
    t.includes('caixa econo') ||
    t.includes('00.360.305') ||
    t.includes('historico/complemento')
  ) return 'caixa'

  // ── OFX ──────────────────────────────────────────────────────────────────
  if (t.includes('<ofx>') || t.includes('<stmttrn>'))
    return 'ofx'

  return 'unknown'
}

export function detectBankFromFilename(filename: string): SupportedBank {
  const f = filename.toLowerCase()
  if (f.includes('nubank') || f.includes('nu_')) return 'nubank'
  if (f.includes('picpay')) return 'picpay'
  if (f.includes('pluxee') || f.includes('sodexo')) return 'pluxee'
  if (f.includes('inter')) return 'inter'
  if (f.includes('bb') || f.includes('brasil')) return 'bb'
  if (f.includes('caixa')) return 'caixa'
  return 'unknown'
}

export const BANK_DISPLAY_NAME: Record<SupportedBank, string> = {
  nubank:    'Nubank',
  picpay:    'PicPay',
  pluxee:    'Pluxee',
  inter:     'Inter',
  bb:        'Banco do Brasil',
  caixa:     'Caixa Econômica Federal',
  ofx:       'OFX',
  itau:      'Itaú',
  bradesco:  'Bradesco',
  santander: 'Santander',
  sicredi:   'Sicredi',
  sicoob:    'Sicoob',
  unknown:   'Desconhecido',
}
