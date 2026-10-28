import type { StatusComissao } from '../entities/comissao'
import type { Produto } from '../entities/produto'
import type { Resumo } from '../entities/resumo'
import type { VendaDetalhada } from '../entities/venda'

export interface TotaisVendas {
  quantidadeVendas: number
  totalVendido: number
  /** Comissões previstas: soma de todas as comissões (pendentes + recebidas). */
  totalComissao: number
  totalPendente: number
  totalRecebido: number
}

/** Soma em centavos inteiros para não acumular erro de ponto flutuante. */
export function somarValores(valores: readonly number[]): number {
  return valores.reduce((acc, v) => acc + Math.round(v * 100), 0) / 100
}

export function totalizarVendas(vendas: readonly VendaDetalhada[]): TotaisVendas {
  return {
    quantidadeVendas: vendas.length,
    totalVendido: somarValores(vendas.map((v) => v.valorTotal)),
    totalComissao: somarValores(vendas.map((v) => v.comissao.valor)),
    totalPendente: somarValores(vendas.filter((v) => v.comissao.status === 'PENDENTE').map((v) => v.comissao.valor)),
    totalRecebido: somarValores(vendas.filter((v) => v.comissao.status === 'RECEBIDA').map((v) => v.comissao.valor)),
  }
}

/** Comissões previstas = pendentes + recebidas. */
export function comissoesPrevistas(resumo: Pick<Resumo, 'totalPendente' | 'totalRecebido'>): number {
  return somarValores([resumo.totalPendente, resumo.totalRecebido])
}

/** Mais recentes primeiro (data da venda, depois id). */
export function ordenarPorDataDesc<T extends Pick<VendaDetalhada, 'dataVenda' | 'id'>>(vendas: readonly T[]): T[] {
  return [...vendas].sort((a, b) => b.dataVenda.localeCompare(a.dataVenda) || b.id - a.id)
}

/** Mensagem de erro do período, ou null se estiver válido. */
export function validarPeriodo(de?: string, ate?: string): string | null {
  if (de && ate && de > ate) return 'A data inicial deve ser anterior ou igual à data final'
  return null
}

/** Compara textos sem diferenciar maiúsculas nem acentos. */
export function mesmoTexto(a: string, b: string): boolean {
  return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0
}

/** Valores distintos (sem diferenciar maiúsculas e acentos), em ordem alfabética. */
function distintos(valores: readonly string[]): string[] {
  const resultado: string[] = []
  for (const v of valores) {
    const limpo = v.trim()
    if (limpo && !resultado.some((r) => mesmoTexto(r, limpo))) resultado.push(limpo)
  }
  return resultado.sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export function fornecedoresDe(produtos: readonly Pick<Produto, 'fornecedor'>[]): string[] {
  return distintos(produtos.map((p) => p.fornecedor))
}

export function categoriasDe(produtos: readonly Pick<Produto, 'categoria'>[]): string[] {
  return distintos(produtos.map((p) => p.categoria))
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('pt-BR')
}

/** Busca por nome, categoria ou fornecedor (sem acento e sem diferenciar maiúsculas) e filtros exatos. */
export function filtrarProdutos<T extends Pick<Produto, 'nome' | 'categoria' | 'fornecedor'>>(
  produtos: readonly T[],
  filtro: { busca?: string; categoria?: string; fornecedor?: string },
): T[] {
  const termo = normalizar(filtro.busca?.trim() ?? '')
  return produtos.filter((p) => {
    if (filtro.categoria && !mesmoTexto(p.categoria, filtro.categoria)) return false
    if (filtro.fornecedor && !mesmoTexto(p.fornecedor, filtro.fornecedor)) return false
    if (!termo) return true
    return [p.nome, p.categoria, p.fornecedor].some((campo) => normalizar(campo).includes(termo))
  })
}

// ---------------------------------------------------------------------------
// Evolução mensal das comissões (gráfico do Início)
// ---------------------------------------------------------------------------

export interface PontoEvolucao {
  /** "AAAA-MM" */
  mes: string
  previstas: number
  recebidas: number
  pendentes: number
}

/**
 * Comissões por mês da venda nos últimos `meses` meses (inclui o mês de `hoje`).
 * Previstas = todas as comissões geradas no mês; recebidas e pendentes conforme o status atual.
 */
export function evolucaoMensal(
  vendas: readonly Pick<VendaDetalhada, 'dataVenda' | 'comissao'>[],
  hoje: Date,
  meses = 6,
): PontoEvolucao[] {
  const pontos: PontoEvolucao[] = []
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
    const mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const doMes = vendas.filter((v) => v.dataVenda.startsWith(mes))
    const soma = (status?: StatusComissao) =>
      somarValores(doMes.filter((v) => !status || v.comissao.status === status).map((v) => v.comissao.valor))
    pontos.push({ mes, previstas: soma(), recebidas: soma('RECEBIDA'), pendentes: soma('PENDENTE') })
  }
  return pontos
}
