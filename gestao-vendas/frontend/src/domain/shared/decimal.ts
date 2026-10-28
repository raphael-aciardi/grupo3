/**
 * Converte texto digitado no padrão brasileiro em número.
 * Aceita "1.234,56", "1234,56", "1234.56", "R$ 19,90". Devolve NaN se não for número.
 */
export function parseDecimalBR(texto: string): number {
  const limpo = texto.replace(/R\$|\s/g, '').trim()
  if (limpo === '') return Number.NaN
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo
  if (!/^-?\d+(\.\d+)?$/.test(normalizado)) return Number.NaN
  return Number(normalizado)
}

/** Formata número para edição em campo de texto ("19,9" -> "19,90"). */
export function formatarDecimalBR(valor: number, casas = 2): string {
  return valor.toFixed(casas).replace('.', ',')
}

/** Quantidade de casas decimais de um número (até 10). */
export function casasDecimais(valor: number): number {
  if (!Number.isFinite(valor)) return 0
  const [, fracao = ''] = String(valor).split('.')
  return fracao.length
}
