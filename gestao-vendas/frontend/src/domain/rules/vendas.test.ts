import { describe, expect, it } from 'vitest'
import type { Produto } from '../entities/produto'
import type { VendaDetalhada } from '../entities/venda'
import { paginar } from './paginacao'
import { gerarCsv, relatorioPorFornecedor } from './relatorios'
import {
  categoriasDe,
  comissoesPrevistas,
  evolucaoMensal,
  filtrarProdutos,
  fornecedoresDe,
  totalizarVendas,
} from './vendas'

let proximoId = 1
function venda(
  dataVenda: string,
  valorTotal: number,
  comissao: number,
  status: 'PENDENTE' | 'RECEBIDA',
  fornecedor = 'Dell',
): VendaDetalhada {
  const id = proximoId++
  return {
    id,
    produtoId: 1,
    dataVenda,
    quantidade: 1,
    valorUnitario: valorTotal,
    valorTotal,
    produtoNome: 'Notebook',
    produtoCategoria: 'Informática',
    produtoFornecedor: fornecedor,
    comissao: {
      id,
      vendaId: id,
      percentual: 5,
      valor: comissao,
      status,
      ...(status === 'RECEBIDA' ? { dataRecebimento: dataVenda } : {}),
    },
    dono: { id: 1, nome: 'Bruno Moreira' },
  }
}

describe('totais de comissões', () => {
  const vendas = [
    venda('2025-04-10', 2500, 125, 'RECEBIDA'),
    venda('2025-04-09', 250, 12.5, 'PENDENTE', 'Logitech'),
    venda('2025-04-08', 400, 20, 'RECEBIDA', 'Redragon'),
    venda('2025-05-02', 0.3, 0.1, 'PENDENTE', 'Logitech'),
    venda('2025-05-03', 0.6, 0.2, 'PENDENTE', 'Logitech'),
  ]

  it('previstas = pendentes + recebidas, sem erro de ponto flutuante', () => {
    const t = totalizarVendas(vendas)
    expect(t).toEqual({
      quantidadeVendas: 5,
      totalVendido: 3150.9,
      totalComissao: 157.8,
      totalPendente: 12.8,
      totalRecebido: 145,
    })
    expect(comissoesPrevistas({ totalPendente: 0.1, totalRecebido: 0.2 })).toBe(0.3)
    expect(comissoesPrevistas(t)).toBe(t.totalComissao)
  })

  it('agrupa por fornecedor, do maior total vendido para o menor', () => {
    expect(relatorioPorFornecedor(vendas)).toEqual([
      { fornecedor: 'Dell', quantidadeVendas: 1, totalVendido: 2500, totalComissao: 125, totalRecebido: 125, totalPendente: 0 },
      {
        fornecedor: 'Redragon',
        quantidadeVendas: 1,
        totalVendido: 400,
        totalComissao: 20,
        totalRecebido: 20,
        totalPendente: 0,
      },
      {
        fornecedor: 'Logitech',
        quantidadeVendas: 3,
        totalVendido: 250.9,
        totalComissao: 12.8,
        totalRecebido: 0,
        totalPendente: 12.8,
      },
    ])
  })
})

describe('evolucaoMensal', () => {
  it('soma as comissões por mês da venda nos últimos meses, incluindo meses vazios', () => {
    const vendas = [
      venda('2026-10-02', 2500, 125, 'RECEBIDA'),
      venda('2026-10-05', 1200, 60, 'PENDENTE'),
      venda('2026-08-20', 400, 20, 'RECEBIDA'),
      venda('2026-04-30', 800, 24, 'RECEBIDA'), // fora da janela de 6 meses
    ]
    const pontos = evolucaoMensal(vendas, new Date(2026, 9, 25), 6)
    expect(pontos.map((p) => p.mes)).toEqual(['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'])
    expect(pontos[3]).toEqual({ mes: '2026-08', previstas: 20, recebidas: 20, pendentes: 0 })
    expect(pontos[4]).toEqual({ mes: '2026-09', previstas: 0, recebidas: 0, pendentes: 0 })
    expect(pontos[5]).toEqual({ mes: '2026-10', previstas: 185, recebidas: 125, pendentes: 60 })
  })

  it('atravessa a virada do ano', () => {
    expect(evolucaoMensal([], new Date(2026, 1, 10), 3).map((p) => p.mes)).toEqual(['2025-12', '2026-01', '2026-02'])
  })
})

describe('produtos: busca e listas de filtro', () => {
  const base = {
    descricao: undefined,
    preco: 1,
    percentualComissao: 5,
    fotoUrl: '',
    ativo: true,
    dono: { id: 1, nome: 'Bruno Moreira' },
  }
  const produtos: Produto[] = [
    { ...base, id: 1, nome: 'Notebook Dell Inspiron', categoria: 'Informática', fornecedor: 'Dell' },
    { ...base, id: 2, nome: 'Mouse Sem Fio', categoria: 'Informática', fornecedor: 'Logitech' },
    { ...base, id: 5, nome: 'Cadeira Gamer', categoria: 'Móveis', fornecedor: 'Flexform' },
    { ...base, id: 6, nome: 'Mesa', categoria: 'moveis', fornecedor: 'flexform' },
  ]

  it('busca por nome, categoria ou fornecedor sem acento e sem diferenciar maiúsculas', () => {
    expect(filtrarProdutos(produtos, { busca: 'informatica' }).map((p) => p.id)).toEqual([1, 2])
    expect(filtrarProdutos(produtos, { busca: 'LOGI' }).map((p) => p.id)).toEqual([2])
    expect(filtrarProdutos(produtos, { busca: 'gamer' }).map((p) => p.id)).toEqual([5])
    expect(filtrarProdutos(produtos, { busca: '   ' })).toHaveLength(4)
  })

  it('combina busca com categoria e fornecedor', () => {
    expect(filtrarProdutos(produtos, { categoria: 'Móveis' }).map((p) => p.id)).toEqual([5, 6])
    expect(filtrarProdutos(produtos, { categoria: 'Móveis', busca: 'mesa' }).map((p) => p.id)).toEqual([6])
    expect(filtrarProdutos(produtos, { fornecedor: 'Dell', busca: 'mouse' })).toEqual([])
  })

  it('lista fornecedores e categorias distintos em ordem alfabética', () => {
    expect(fornecedoresDe(produtos)).toEqual(['Dell', 'Flexform', 'Logitech'])
    expect(categoriasDe(produtos)).toEqual(['Informática', 'Móveis'])
  })
})

describe('paginar', () => {
  const itens = Array.from({ length: 23 }, (_, i) => i + 1)

  it('10 itens por página', () => {
    expect(paginar(itens, 1)).toMatchObject({ pagina: 1, totalPaginas: 3, total: 23, itens: itens.slice(0, 10) })
    expect(paginar(itens, 3).itens).toEqual([21, 22, 23])
  })

  it('ajusta página fora do intervalo e lista vazia', () => {
    expect(paginar(itens, 99).pagina).toBe(3)
    expect(paginar(itens, 0).pagina).toBe(1)
    expect(paginar([], 1)).toEqual({ itens: [], pagina: 1, totalPaginas: 1, total: 0 })
  })
})

describe('gerarCsv', () => {
  it('usa ponto e vírgula, vírgula decimal, BOM e escapa aspas', () => {
    const csv = gerarCsv(['Produto', 'Valor'], [
      ['Monitor 24"', 1200],
      ['Mouse; sem fio', 12.5],
      ['Vazio', undefined],
    ])
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Produto;Valor',
      '"Monitor 24""";1200,00',
      '"Mouse; sem fio";12,50',
      'Vazio;',
      '',
    ])
  })
})
