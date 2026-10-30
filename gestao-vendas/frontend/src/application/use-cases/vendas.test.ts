import { describe, expect, it, vi } from 'vitest'
import type { AlteracaoStatusComissao, Comissao, DadosVenda, Repositorios, VendaDetalhada, VendaFormDados } from '@/domain'
import { atualizarVenda, paraDadosVenda, registrarVenda } from './vendas'

function vendaDetalhada(dados: DadosVenda, status: Comissao['status'] = 'PENDENTE'): VendaDetalhada {
  return {
    id: 10,
    produtoId: dados.produtoId,
    dataVenda: dados.dataVenda,
    quantidade: dados.quantidade,
    valorUnitario: dados.valorUnitario,
    valorTotal: dados.valorUnitario,
    observacao: dados.observacao,
    produtoNome: 'Notebook Dell Inspiron',
    produtoCategoria: 'Informática',
    produtoFornecedor: 'Dell',
    comissao: { id: 20, vendaId: 10, percentual: 5, valor: 125, status },
    dono: { id: 1, nome: 'Bruno Moreira' },
  }
}

/** Repositórios falsos: só vendas e comissões importam aqui. */
function reposFalsos(statusDevolvido: Comissao['status']) {
  const registrar = vi.fn(async (dados: DadosVenda) => vendaDetalhada(dados, statusDevolvido))
  const atualizar = vi.fn(async (_id: number, dados: DadosVenda) => vendaDetalhada(dados, 'PENDENTE'))
  const alterarStatus = vi.fn(
    async (id: number, alteracao: AlteracaoStatusComissao): Promise<Comissao> => ({
      id,
      vendaId: 10,
      percentual: 5,
      valor: 125,
      ...alteracao,
    }),
  )
  const repos = {
    vendas: { registrar, atualizar, listar: vi.fn(), excluir: vi.fn() },
    comissoes: { alterarStatus },
  } as unknown as Repositorios
  return { repos, registrar, atualizar, alterarStatus }
}

const form: VendaFormDados = {
  produtoId: 1,
  fornecedor: 'Dell',
  valorVenda: 2500,
  dataVenda: '2025-04-10',
  status: 'RECEBIDA',
  observacao: 'Pago pelo fornecedor',
  foto: undefined,
}

describe('registrar venda com status inicial', () => {
  it('o valor da venda vira quantidade 1 e o status vai no corpo', () => {
    expect(paraDadosVenda(form)).toEqual({
      produtoId: 1,
      dataVenda: '2025-04-10',
      quantidade: 1,
      valorUnitario: 2500,
      comprador: undefined,
      observacao: 'Pago pelo fornecedor',
      statusComissao: 'RECEBIDA',
    })
  })

  it('não faz PATCH quando a API já aplicou o status', async () => {
    const { repos, registrar, alterarStatus } = reposFalsos('RECEBIDA')
    const venda = await registrarVenda(repos, form)
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ statusComissao: 'RECEBIDA' }), undefined)
    expect(alterarStatus).not.toHaveBeenCalled()
    expect(venda.comissao.status).toBe('RECEBIDA')
  })

  it('se a API ignorar o status, marca como recebida na data da venda', async () => {
    const { repos, alterarStatus } = reposFalsos('PENDENTE')
    const venda = await registrarVenda(repos, form)
    expect(alterarStatus).toHaveBeenCalledWith(20, { status: 'RECEBIDA', dataRecebimento: '2025-04-10' })
    expect(venda.comissao).toMatchObject({ status: 'RECEBIDA', dataRecebimento: '2025-04-10' })
  })

  it('status Pendente não faz PATCH', async () => {
    const { repos, alterarStatus } = reposFalsos('PENDENTE')
    await registrarVenda(repos, { ...form, status: 'PENDENTE' })
    expect(alterarStatus).not.toHaveBeenCalled()
  })

  it('envia a foto opcional junto', async () => {
    const { repos, registrar } = reposFalsos('PENDENTE')
    const foto = new File(['x'], 'venda.png', { type: 'image/png' })
    await registrarVenda(repos, { ...form, status: 'PENDENTE', foto })
    expect(registrar).toHaveBeenCalledWith(expect.anything(), foto)
  })
})

describe('editar venda', () => {
  it('mantém o comprador, não manda status no PUT e muda o status pelo PATCH', async () => {
    const { repos, atualizar, alterarStatus } = reposFalsos('PENDENTE')
    const atual = { ...vendaDetalhada(paraDadosVenda(form), 'PENDENTE'), comprador: 'Loja X' }
    const salva = await atualizarVenda(repos, atual, form)
    expect(atualizar).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ comprador: 'Loja X', statusComissao: undefined, valorUnitario: 2500 }),
      undefined,
    )
    expect(alterarStatus).toHaveBeenCalledWith(20, { status: 'RECEBIDA', dataRecebimento: '2025-04-10' })
    expect(salva.comissao.status).toBe('RECEBIDA')
  })
})
