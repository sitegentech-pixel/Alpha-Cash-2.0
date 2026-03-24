export type SupportedBank =
  | 'nubank' | 'picpay' | 'pluxee' | 'inter'
  | 'bb' | 'caixa' | 'bradesco' | 'ofx'
  | 'itau' | 'santander' | 'sicredi' | 'sicoob'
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
  // "Saldo ao final do dia" aparece no corpo de cada página (formato novo).
  // "PicPay Serviços S/A" aparece apenas no rodapé — pode não ser extraído.
  if (
    t.includes('picpay') ||
    t.includes('22.896.431') ||
    t.includes('22896431') ||
    t.includes('saldo ao final do dia')
  ) return 'picpay'

  // ── PDF: Nubank ──────────────────────────────────────────────────────────
  if (t.includes('nu pagamentos') || t.includes('nubank') || t.includes('roxinho'))
    return 'nubank'

  // ── PDF: Pluxee / Sodexo ─────────────────────────────────────────────────
  // Baseado no texto real extraído de PDFs Pluxee:
  // - "Extrato Multibenefícios" → normalizado: "extrato multibeneficios"
  // - "Saldo total das carteiras" — linha de resumo do extrato
  // - "DISPONIBILIZACAO DE BENEFICIO ONLINE" — crédito recorrente
  // - "Compra no Alimentação" / "Compra no Refeição" — débitos comuns
  if (
    t.includes('pluxee') ||
    t.includes('sodexo') ||
    t.includes('multibeneficios') ||
    t.includes('multibenef') ||
    t.includes('saldo total das carteiras') ||
    t.includes('disponibilizacao de beneficio') ||
    t.includes('compra no alimentacao') ||
    t.includes('compra no refeicao')
  ) return 'pluxee'

  // ── PDF: Inter ───────────────────────────────────────────────────────────
  if (t.includes('banco inter') || t.includes('00.416.968') || t.includes('bancointer'))
    return 'inter'

  // ── PDF: Bradesco ─────────────────────────────────────────────────────────
  // "Bradesco Celular" aparece no cabeçalho dos extratos do app Bradesco.
  // A segunda condição cobre outros PDFs Bradesco com agência/movimentação.
  if (
    t.includes('bradesco celular') ||
    (t.includes('bradesco') && (t.includes('movimentacao entre') || t.includes('cod. lanc')))
  ) return 'bradesco'

  // ── PDF: Banco do Brasil ─────────────────────────────────────────────────
  // Marcadores do cabeçalho/tabela do extrato BB (visíveis na linha 1 ou 2)
  if (
    t.includes('banco do brasil') ||
    t.includes('00.000.000/0001-91') ||
    t.includes('ag. origem') ||
    t.includes('extrato de conta corrente') ||
    t.includes('dt. balancete') ||
    t.includes('dt. movimento')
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
  bradesco:  'Bradesco',
  ofx:       'OFX',
  itau:      'Itaú',
  santander: 'Santander',
  sicredi:   'Sicredi',
  sicoob:    'Sicoob',
  unknown:   'Desconhecido',
}
