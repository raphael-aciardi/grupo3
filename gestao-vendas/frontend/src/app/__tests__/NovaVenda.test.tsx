import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ValidacaoError } from '@/domain'
import { criarReposDeTeste, escolherOpcao, moeda, renderizarApp } from './renderizarApp'

async function abrirRegistrarVenda(repos = criarReposDeTeste()) {
  const app = await renderizarApp('/vendas/nova', { repos })
  await screen.findByRole('heading', { name: 'Registrar Venda' })
  await screen.findByRole('combobox', { name: 'Produto' })
  return app
}

describe('Registrar Venda', () => {
  it('ao escolher o produto preenche fornecedor e valor e mostra a comissão', async () => {
    const { user } = await abrirRegistrarVenda()
    const dica = () => screen.getByTestId('comissao-calculada')

    expect(dica()).toHaveTextContent('A comissão é calculada pelo percentual do produto.')

    // Notebook Dell Inspiron: R$ 2.500,00 com 5%
    await escolherOpcao(user, 'Produto', 'Notebook Dell Inspiron')
    expect(screen.getByRole('combobox', { name: 'Fornecedor' })).toHaveTextContent('Dell')
    expect(screen.getByRole('textbox', { name: 'Valor da venda (R$)' })).toHaveValue('2500,00')
    expect(dica()).toHaveTextContent(moeda('125,00'))
    expect(dica()).toHaveTextContent('(5%)')

    const valor = screen.getByRole('textbox', { name: 'Valor da venda (R$)' })
    await user.clear(valor)
    await user.type(valor, '1.999,99')
    // 1.999,99 × 5% = 99,9995 -> 100,00
    expect(dica()).toHaveTextContent(moeda('100,00'))
  })

  it('escolher o fornecedor filtra os produtos e limpa um produto de outro fornecedor', async () => {
    const { user } = await abrirRegistrarVenda()
    await escolherOpcao(user, 'Produto', 'Mouse Sem Fio')
    await escolherOpcao(user, 'Fornecedor', 'Flexform')

    expect(screen.getByRole('combobox', { name: 'Produto' })).toHaveTextContent('Selecione o produto')
    await user.click(screen.getByRole('combobox', { name: 'Produto' }))
    const opcoes = await screen.findAllByRole('option')
    expect(opcoes.map((o) => o.textContent)).toEqual(['Cadeira Gamer'])
  })

  it('registra a venda pendente (mock) e deixa o formulário pronto para a próxima', async () => {
    const { user, repos } = await abrirRegistrarVenda()
    const antes = await repos.vendas.listar()

    await escolherOpcao(user, 'Produto', 'Monitor 24"')
    await user.type(screen.getByRole('textbox', { name: 'Observações (opcional)' }), 'Entrega na sexta')
    await user.click(screen.getByRole('button', { name: 'Salvar Venda' }))

    expect(await screen.findByText('Venda registrada')).toBeInTheDocument()
    expect(screen.getByText(/Comissão de R\$\s60,00 pendente/)).toBeInTheDocument()

    const depois = await repos.vendas.listar()
    expect(depois).toHaveLength(antes.length + 1)
    const nova = depois.find((v) => v.observacao === 'Entrega na sexta')
    expect(nova).toMatchObject({
      produtoId: 4,
      produtoFornecedor: 'AOC',
      quantidade: 1,
      valorUnitario: 1200,
      valorTotal: 1200,
      comissao: { percentual: 5, valor: 60, status: 'PENDENTE' },
    })
    expect(nova?.comissao.dataRecebimento).toBeUndefined()

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Produto' })).toHaveTextContent('Selecione o produto'),
    )
    expect(screen.getByRole('textbox', { name: 'Observações (opcional)' })).toHaveValue('')
  })

  it('com status "Recebida" a comissão já nasce recebida na data da venda', async () => {
    const { user, repos } = await abrirRegistrarVenda()

    await escolherOpcao(user, 'Produto', 'Cadeira Gamer')
    const data = screen.getByLabelText(/^Data da venda/)
    await user.clear(data)
    await user.type(data, '2026-10-20')
    await escolherOpcao(user, 'Status da venda', 'Recebida')
    await user.type(screen.getByRole('textbox', { name: 'Observações (opcional)' }), 'Pago à vista')
    await user.click(screen.getByRole('button', { name: 'Salvar Venda' }))

    expect(await screen.findByText(/Comissão de R\$\s24,00 já recebida/)).toBeInTheDocument()
    const nova = (await repos.vendas.listar()).find((v) => v.observacao === 'Pago à vista')
    expect(nova?.comissao).toMatchObject({ status: 'RECEBIDA', dataRecebimento: '2026-10-20', valor: 24 })
  })

  it('valida os campos antes de enviar', async () => {
    const { user, repos } = await abrirRegistrarVenda()
    const antes = (await repos.vendas.listar()).length

    await user.clear(screen.getByLabelText(/^Data da venda/))
    await user.click(screen.getByRole('button', { name: 'Salvar Venda' }))

    expect(await screen.findByText('Escolha o produto vendido')).toBeInTheDocument()
    expect(screen.getByText('Escolha o fornecedor')).toBeInTheDocument()
    expect(screen.getByText('Informe o valor da venda')).toBeInTheDocument()
    expect(screen.getByText('Informe a data da venda')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Valor da venda (R$)' })).toHaveAttribute('aria-invalid', 'true')
    expect(await repos.vendas.listar()).toHaveLength(antes)
  })

  it('mostra no campo certo o erro 400 vindo da API', async () => {
    const repos = criarReposDeTeste()
    repos.vendas.registrar = async () => {
      throw new ValidacaoError({ valorVenda: 'Valor acima do limite permitido' })
    }
    const { user } = await abrirRegistrarVenda(repos)

    await escolherOpcao(user, 'Produto', 'Teclado Mecânico')
    await user.click(screen.getByRole('button', { name: 'Salvar Venda' }))

    const mensagem = await screen.findByText('Valor acima do limite permitido')
    const valor = screen.getByRole('textbox', { name: 'Valor da venda (R$)' })
    expect(valor).toHaveAttribute('aria-describedby', expect.stringContaining(mensagem.id))
    expect(valor).toHaveAttribute('aria-invalid', 'true')
  })

  it('a foto é opcional e aceita só imagens', async () => {
    const { user } = await abrirRegistrarVenda()
    const campo = screen.getByLabelText(/Foto do produto/, { selector: 'input' })
    await user.upload(campo, new File(['x'], 'nota.png', { type: 'image/png' }))
    expect(within(campo.parentElement as HTMLElement).getByText('nota.png')).toBeInTheDocument()
  })
})
