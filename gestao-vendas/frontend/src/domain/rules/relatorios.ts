import type { VendaDetalhada } from '../entities/venda'
import { somarValores } from './vendas'

export interface LinhaFornecedor {
  fornecedor: string
  quantidadeVendas: number
  totalVendido: number
  totalComissao: number
  totalRecebido: number
  totalPendente: number
}

/** Agrupa as vendas pelo fornecedor do produto, do maior total vendido para o menor. */
export function relatorioPorFornecedor(vendas: readonly VendaDetalhada[]): LinhaFornecedor[] {
  const grupos = new Map<string, VendaDetalhada[]>()
  for (const v of vendas) {
    const chave = v.produtoFornecedor || 'Sem fornecedor'
    grupos.set(chave, [...(grupos.get(chave) ?? []), v])
  }
  return [...grupos.entries()]
    .map(([fornecedor, doGrupo]) => ({
      fornecedor,
      quantidadeVendas: doGrupo.length,
      totalVendido: somarValores(doGrupo.map((v) => v.valorTotal)),
      totalComissao: somarValores(doGrupo.map((v) => v.comissao.valor)),
      totalRecebido: somarValores(doGrupo.filter((v) => v.comissao.status === 'RECEBIDA').map((v) => v.comissao.valor)),
      totalPendente: somarValores(doGrupo.filter((v) => v.comissao.status === 'PENDENTE').map((v) => v.comissao.valor)),
    }))
    .sort((a, b) => b.totalVendido - a.totalVendido || a.fornecedor.localeCompare(b.fornecedor, 'pt-BR'))
}

/** Marca de ordem de bytes: faz o Excel abrir o CSV em UTF-8. */
const BOM = String.fromCharCode(0xfeff)

export type CelulaCsv = string | number | undefined

function celulaCsv(valor: CelulaCsv): string {
  if (valor === undefined) return ''
  // Números com vírgula decimal: o Excel em português abre direto.
  const texto = typeof valor === 'number' ? valor.toFixed(2).replace('.', ',') : valor
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

/** CSV separado por ponto e vírgula (padrão do Excel no Brasil), com BOM para manter os acentos. */
export function gerarCsv(cabecalho: readonly string[], linhas: readonly (readonly CelulaCsv[])[]): string {
  const todas = [cabecalho, ...linhas].map((linha) => linha.map(celulaCsv).join(';'))
  return `${BOM}${todas.join('\r\n')}\r\n`
}
