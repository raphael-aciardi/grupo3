export const ITENS_POR_PAGINA = 10

export interface Pagina<T> {
  itens: T[]
  /** Página atual, ajustada para o intervalo válido (1..totalPaginas). */
  pagina: number
  totalPaginas: number
  total: number
}

export function paginar<T>(itens: readonly T[], pagina: number, porPagina = ITENS_POR_PAGINA): Pagina<T> {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina))
  const atual = Math.min(Math.max(1, Math.trunc(pagina) || 1), totalPaginas)
  const inicio = (atual - 1) * porPagina
  return { itens: itens.slice(inicio, inicio + porPagina), pagina: atual, totalPaginas, total: itens.length }
}
