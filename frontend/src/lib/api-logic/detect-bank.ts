export type SupportedBank =
  | 'nubank' | 'picpay' | 'pluxee' | 'inter'
  | 'bb' | 'caixa' | 'ofx'
  | 'itau' | 'bradesco' | 'santander' | 'sicredi' | 'sicoob'
  | 'unknown'

/**
 * Detecta o banco a partir do texto extraído de um PDF ou CSV.
 *
 * Ordem de verificação: padrões mais específicos primeiro para evitar
 * falsos positivos (ex: "banco do brasil" aparece em outros docs).
 */
export function detectBank(text: string): SupportedBank {
  const t = text.toLowerCase()

  // ── CSV: Nubank ──────────────────────────────────────────────────────────
  // Cabeçalho típico: Data,Valor,Identificador,Descrição  (vírgula, sem ponto-e-vírgula)
  // Verificamos só as primeiras 300 chars para evitar falsos positivos no corpo do texto
  const head = text.substring(0, 300).toLowerCase()
  if (
    /^"?data"?,"?valor"?/im.test(text.substring(0, 300)) &&
    head.includes('descrição') &&
    !head.includes(';')
  ) return 'nubank'

  // ── CSV: Inter ───────────────────────────────────────────────────────────
  // Cabeçalho: Data Lançamento;Histórico;Descrição;Valor;Saldo  (ponto-e-vírgula)
  if (
    t.includes('data lançamento') ||
    t.includes('data lancamento') ||
    (t.includes('histórico') && t.includes('saldo') && text.includes(';'))
  ) return 'inter'

  // ── PDF: PicPay ──────────────────────────────────────────────────────────
  if (t.includes('picpay serviços') || t.includes('22.896.431'))
    return 'picpay'

  // ── PDF: Nubank ──────────────────────────────────────────────────────────
  if (t.includes('nu pagamentos') || t.includes('nubank.com.br') || t.includes('roxinho'))
    return 'nubank'

  // ── PDF: Pluxee / Sodexo ─────────────────────────────────────────────────
  if (t.includes('pluxee') || t.includes('sodexo') || t.includes('multibenefício') || t.includes('multibenef'))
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
    t.includes('caixa econômica') ||
    t.includes('caixa economica') ||
    t.includes('00.360.305') ||
    t.includes('caixa economica federal') ||
    t.includes('histórico/complemento')
  ) return 'caixa'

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
