import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Repositorios } from '@/domain'
import { SENHA_EXEMPLO } from '@/infrastructure'
import {
  LOGIN_ADMIN,
  LOGIN_VENDEDORA,
  criarReposComVendedora,
  escolherOpcao,
  renderizarApp,
} from './renderizarApp'

/** Vendas e produtos da base de teste, por dono, vistos pelo administrador. */
async function dadosPorDono(repos: Repositorios) {
  await repos.auth.login(LOGIN_ADMIN, SENHA_EXEMPLO)
  const vendas = await repos.vendas.listar()
  const produtos = await repos.produtos.listar()
  await repos.auth.logout()
  return {
    vendasDaAna: vendas.filter((v) => v.dono.nome === 'Ana Souza'),
    vendasDoAdmin: vendas.filter((v) => v.dono.nome === 'Bruno Moreira'),
    produtosDaAna: produtos.filter((p) => p.dono.nome === 'Ana Souza'),
    produtosDoAdmin: produtos.filter((p) => p.dono.nome === 'Bruno Moreira'),
  }
}

const tabelaHistorico = () => screen.findByRole('table', { name: 'Vendas e comissões do filtro atual' })

describe('Histórico: coluna e filtro Vendedor', () => {
  it('o administrador vê a coluna Vendedor, as vendas de todos e filtra por vendedor', async () => {
    const repos = criarReposComVendedora()
    const { vendasDaAna } = await dadosPorDono(repos)
    const { user } = await renderizarApp('/historico', { repos })

    let tabela = await tabelaHistorico()
    expect(within(tabela).getByRole('columnheader', { name: 'Vendedor' })).toBeInTheDocument()
    await waitFor(() => expect(within(tabela).getAllByText('Bruno Moreira').length).toBeGreaterThan(0))

    await escolherOpcao(user, 'Vendedor', 'Ana Souza')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    await waitFor(() => {
      tabela = screen.getByRole('table', { name: 'Vendas e comissões do filtro atual' })
      expect(within(tabela).getAllByRole('row')).toHaveLength(vendasDaAna.length + 1)
    })
    expect(within(tabela).queryByText('Bruno Moreira')).not.toBeInTheDocument()
    expect(within(tabela).getAllByText('Ana Souza')).toHaveLength(vendasDaAna.length)
    expect(screen.getByText(new RegExp(`${vendasDaAna.length} vendas`))).toBeInTheDocument()
  })

  it('os produtos do filtro acompanham o vendedor escolhido', async () => {
    const { user } = await renderizarApp('/historico', { repos: criarReposComVendedora() })
    await tabelaHistorico()

    await escolherOpcao(user, 'Vendedor', 'Ana Souza')
    await user.click(screen.getByRole('combobox', { name: 'Produto' }))
    const nomes = (await screen.findAllByRole('option')).map((o) => o.textContent)
    expect(nomes).toEqual(['Todos', 'Webcam Full HD', 'Headphone Bluetooth'])
  })

  it('o vendedor não vê o filtro nem a coluna e só recebe as próprias vendas, mesmo com ?usuario= na URL', async () => {
    const repos = criarReposComVendedora()
    const { vendasDaAna } = await dadosPorDono(repos)
    await renderizarApp('/historico?usuario=1', { repos, como: LOGIN_VENDEDORA })

    const tabela = await tabelaHistorico()
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(vendasDaAna.length + 1))
    expect(within(tabela).queryByRole('columnheader', { name: 'Vendedor' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Vendedor' })).not.toBeInTheDocument()
    expect(within(tabela).queryByText('Bruno Moreira')).not.toBeInTheDocument()
    expect(within(tabela).getAllByText('Webcam Full HD', { selector: 'a' }).length).toBeGreaterThan(0)
  })
})

describe('Comissões e Relatórios: visão do administrador', () => {
  it('Comissões: o admin tem coluna e filtro Vendedor, e os totais seguem o vendedor escolhido', async () => {
    const repos = criarReposComVendedora()
    const { vendasDaAna } = await dadosPorDono(repos)
    const { user } = await renderizarApp('/comissoes', { repos })
    const tabela = await screen.findByRole('table', { name: /Comissões do filtro atual/ })
    expect(within(tabela).getByRole('columnheader', { name: 'Vendedor' })).toBeInTheDocument()

    await escolherOpcao(user, 'Vendedor', 'Ana Souza')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    const comissaoTotal = vendasDaAna.reduce((s, v) => s + Math.round(v.comissao.valor * 100), 0) / 100
    const esperado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
      .format(comissaoTotal)
      .replace(/\s/g, ' ')
    const totais = screen.getByRole('region', { name: 'Totais do filtro' })
    await waitFor(() => {
      const cartao = within(totais).getByText('Total previsto').closest('[data-slot="card"]') as HTMLElement
      expect(cartao).toHaveTextContent(esperado)
    })
  })

  it('Comissões: o vendedor não vê coluna nem filtro Vendedor', async () => {
    await renderizarApp('/comissoes', { repos: criarReposComVendedora(), como: LOGIN_VENDEDORA })
    const tabela = await screen.findByRole('table', { name: /Comissões do filtro atual/ })
    expect(within(tabela).queryByRole('columnheader', { name: 'Vendedor' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Vendedor' })).not.toBeInTheDocument()
  })

  it('Relatórios: o admin filtra por vendedor e o relatório ganha a coluna e o nome do vendedor', async () => {
    const { user } = await renderizarApp('/relatorios', { repos: criarReposComVendedora() })
    await screen.findByRole('heading', { name: 'Relatórios' })

    await escolherOpcao(user, 'Vendedor', 'Ana Souza')
    await user.click(screen.getByRole('button', { name: 'Gerar Relatório' }))

    const relatorio = await screen.findByRole('region', { name: 'Relatório de Vendas' })
    expect(await within(relatorio).findByText(/Vendedor: Ana Souza/)).toBeInTheDocument()
    const tabela = await within(relatorio).findByRole('table', { name: 'Vendas do relatório' })
    expect(within(tabela).getByRole('columnheader', { name: 'Vendedor' })).toBeInTheDocument()
    expect(within(tabela).queryByText('Bruno Moreira')).not.toBeInTheDocument()
  })

  it('Relatórios: o vendedor não vê o filtro Vendedor nem a coluna', async () => {
    const { user } = await renderizarApp('/relatorios', { repos: criarReposComVendedora(), como: LOGIN_VENDEDORA })
    await screen.findByRole('heading', { name: 'Relatórios' })
    expect(screen.queryByRole('combobox', { name: 'Vendedor' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Gerar Relatório' }))
    const tabela = await screen.findByRole('table', { name: 'Vendas do relatório' })
    expect(within(tabela).queryByRole('columnheader', { name: 'Vendedor' })).not.toBeInTheDocument()
  })
})

describe('Início: visão do administrador', () => {
  it('o admin vê os números de todos e escolhe um vendedor; o vendedor vê só os dele, sem filtro', async () => {
    const repos = criarReposComVendedora()
    const { vendasDaAna, vendasDoAdmin } = await dadosPorDono(repos)

    const admin = await renderizarApp('/', { repos })
    const regiao = await screen.findByRole('region', { name: 'Resumo das comissões' })
    const total = vendasDaAna.length + vendasDoAdmin.length
    expect(await within(regiao).findByText(`${total} vendas registradas`)).toBeInTheDocument()

    await escolherOpcao(admin.user, 'Vendedor', 'Ana Souza')
    expect(await within(regiao).findByText(`${vendasDaAna.length} vendas registradas`)).toBeInTheDocument()
    const ultimas = await screen.findByRole('table', { name: 'As 5 vendas mais recentes' })
    expect(within(ultimas).getByRole('columnheader', { name: 'Vendedor' })).toBeInTheDocument()
    await waitFor(() => expect(within(ultimas).queryByText('Bruno Moreira')).not.toBeInTheDocument())
    admin.unmount()

    await renderizarApp('/', { repos, como: LOGIN_VENDEDORA })
    const regiaoDela = await screen.findByRole('region', { name: 'Resumo das comissões' })
    expect(await within(regiaoDela).findByText(`${vendasDaAna.length} vendas registradas`)).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Vendedor' })).not.toBeInTheDocument()
    const tabelaDela = await screen.findByRole('table', { name: 'As 5 vendas mais recentes' })
    expect(within(tabelaDela).queryByRole('columnheader', { name: 'Vendedor' })).not.toBeInTheDocument()
  })
})

describe('Registros de outro dono: só leitura', () => {
  it('Detalhes da comissão: o admin vê o vendedor mas não tem editar, excluir nem mudar o status', async () => {
    const repos = criarReposComVendedora()
    const { vendasDaAna, vendasDoAdmin } = await dadosPorDono(repos)

    const alheia = await renderizarApp(`/comissoes/${vendasDaAna[0]!.id}`, { repos })
    expect(await screen.findByRole('heading', { name: 'Detalhes da Comissão' })).toBeInTheDocument()
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument()
    expect(screen.getByText('Somente Ana Souza pode alterar esta venda e a comissão.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar venda' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Excluir venda' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Marcar como recebida|Voltar para pendente/ })).not.toBeInTheDocument()
    alheia.unmount()

    await renderizarApp(`/comissoes/${vendasDoAdmin[0]!.id}`, { repos })
    expect(await screen.findByRole('button', { name: 'Editar venda' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Excluir venda' })).toBeInTheDocument()
  })

  it('Editar venda de outro dono pela URL: mostra o aviso e não abre o formulário', async () => {
    const repos = criarReposComVendedora()
    const { vendasDaAna } = await dadosPorDono(repos)
    await renderizarApp(`/vendas/${vendasDaAna[0]!.id}/editar`, { repos })

    expect(await screen.findByText('Somente o dono pode alterar este registro.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).not.toBeInTheDocument()
  })

  it('o vendedor não enxerga a venda do admin nem pelo endereço (como se não existisse)', async () => {
    const repos = criarReposComVendedora()
    const { vendasDoAdmin } = await dadosPorDono(repos)
    await renderizarApp(`/comissoes/${vendasDoAdmin[0]!.id}`, { repos, como: LOGIN_VENDEDORA })

    expect(await screen.findByText('Venda não encontrada.')).toBeInTheDocument()
    expect(screen.queryByText('Bruno Moreira')).not.toBeInTheDocument()
  })

  it('Produtos: o admin vê a coluna Vendedor e só tem editar/excluir nos próprios produtos', async () => {
    const repos = criarReposComVendedora()
    const { produtosDaAna, produtosDoAdmin } = await dadosPorDono(repos)
    await renderizarApp('/produtos', { repos })

    const tabela = await screen.findByRole('table', { name: 'Produtos e materiais cadastrados' })
    expect(within(tabela).getByRole('columnheader', { name: 'Vendedor' })).toBeInTheDocument()
    const ativosDoAdmin = produtosDoAdmin.filter((p) => p.ativo)
    await waitFor(() =>
      expect(within(tabela).getAllByRole('row')).toHaveLength(ativosDoAdmin.length + produtosDaAna.length + 1),
    )
    expect(within(tabela).getAllByText('Somente leitura')).toHaveLength(produtosDaAna.length)
    expect(within(tabela).queryByRole('button', { name: 'Excluir Webcam Full HD' })).not.toBeInTheDocument()
    expect(within(tabela).getByRole('button', { name: 'Excluir Notebook Dell Inspiron' })).toBeInTheDocument()
  })

  it('Produtos: o vendedor só vê os próprios, sem a coluna Vendedor', async () => {
    const repos = criarReposComVendedora()
    const { produtosDaAna } = await dadosPorDono(repos)
    await renderizarApp('/produtos', { repos, como: LOGIN_VENDEDORA })

    const tabela = await screen.findByRole('table', { name: 'Produtos e materiais cadastrados' })
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(produtosDaAna.length + 1))
    expect(within(tabela).queryByRole('columnheader', { name: 'Vendedor' })).not.toBeInTheDocument()
    expect(within(tabela).queryByText('Notebook Dell Inspiron')).not.toBeInTheDocument()
    expect(within(tabela).queryByText('Somente leitura')).not.toBeInTheDocument()
  })

  it('Editar produto de outro dono pela URL: mostra o aviso e não abre o formulário', async () => {
    const repos = criarReposComVendedora()
    const { produtosDaAna } = await dadosPorDono(repos)
    await renderizarApp(`/produtos/${produtosDaAna[0]!.id}/editar`, { repos })

    expect(await screen.findByText('Somente o dono pode alterar este registro.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar Produto' })).not.toBeInTheDocument()
  })

  it('Registrar venda: o admin escolhe só entre os próprios produtos', async () => {
    const { user } = await renderizarApp('/vendas/nova', { repos: criarReposComVendedora() })
    await screen.findByRole('heading', { name: 'Registrar Venda' })

    await user.click(await screen.findByRole('combobox', { name: 'Produto' }))
    const nomes = (await screen.findAllByRole('option')).map((o) => o.textContent)
    expect(nomes).toContain('Notebook Dell Inspiron')
    expect(nomes).not.toContain('Webcam Full HD')
    expect(nomes).not.toContain('Headphone Bluetooth')
  })
})
