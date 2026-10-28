import type { StatusComissao } from '@/domain'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'] as const
const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const

export function formatarMoeda(valor: number): string {
  return moeda.format(valor)
}

export function formatarNumero(valor: number): string {
  return numero.format(valor)
}

export function formatarPercentual(valor: number): string {
  return `${numero.format(valor)}%`
}

/** "2026-10-25" -> "25/10/2026", sem passar por Date (evita deslocamento de fuso). */
export function formatarData(iso?: string): string {
  if (!iso) return '—'
  const [ano, mes, dia] = iso.split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso
}

/** "2026-10" -> "Out" (eixo do gráfico). */
export function formatarMesCurto(anoMes: string): string {
  const mes = Number(anoMes.split('-')[1])
  return MESES_CURTOS[mes - 1] ?? anoMes
}

/** "2026-10" -> "outubro de 2026" (leitor de tela e dica do gráfico). */
export function formatarMesPorExtenso(anoMes: string): string {
  const [ano, mes] = anoMes.split('-')
  return `${MESES[Number(mes) - 1] ?? mes} de ${ano}`
}

/** Intervalo de datas: "01/04/2025 - 30/04/2025", "A partir de 01/04/2025"... */
export function formatarPeriodo(de?: string, ate?: string): string | null {
  if (de && ate) return `${formatarData(de)} - ${formatarData(ate)}`
  if (de) return `A partir de ${formatarData(de)}`
  if (ate) return `Até ${formatarData(ate)}`
  return null
}

export const ROTULO_STATUS: Record<StatusComissao, string> = { PENDENTE: 'Pendente', RECEBIDA: 'Recebida' }
