import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ErroInesperado, NaoAutenticadoError } from '@/domain'
import { SENHA_EXEMPLO } from '@/infrastructure'
import {
  LOGIN_ADMIN,
  criarReposDeTeste,
  entrarPelaTela,
  escolherOpcao,
  moeda,
  renderizarApp,
} from './renderizarApp'

describe('Acesso com login e senha', () => {
  it('mostra os campos Login e Senha com o autocomplete certo e valida antes de enviar', async () => {
    const { user } = await renderizarApp('/', { logado: false })

    await screen.findByRole('heading', { name: 'Acesso ao Sistema' })
    const login = screen.getByLabelText('Login')
    expect(login).toHaveAttribute('autocomplete', 'username')
    expect(screen.getByLabelText('Senha')).toHaveAttribute('autocomplete', 'current-password')
    expect(login).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Informe seu login')).toBeInTheDocument()
    expect(screen.getByText('Informe sua senha')).toBeInTheDocument()

    const senha = screen.getByLabelText('Senha')
    expect(senha).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(senha).toHaveAttribute('type', 'text')
  })

  it('recusa login ou senha errados com a mensagem da API e entra com os certos', async () => {
    const { user } = await renderizarApp('/', { logado: false })
    await screen.findByRole('heading', { name: 'Acesso ao Sistema' })

    await entrarPelaTela(user, LOGIN_ADMIN, 'senha-errada')
    expect(await screen.findByText('Login ou senha incorretos.')).toBeInTheDocument()
    // Só a senha é limpa; o login fica para a pessoa corrigir.
    expect(screen.getByLabelText('Senha')).toHaveValue('')
    expect(screen.getByLabelText('Login')).toHaveValue(LOGIN_ADMIN)

    await user.type(screen.getByLabelText('Senha'), SENHA_EXEMPLO)
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('heading', { name: 'Olá!' })).toBeInTheDocument()
  })

  it('não diferencia maiúsculas no login e a mensagem de login inexistente é a mesma da senha errada', async () => {
    const { user } = await renderizarApp('/', { logado: false })
    await entrarPelaTela(user, 'fantasma', SENHA_EXEMPLO)
    expect(await screen.findByText('Login ou senha incorretos.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Login'))
    await user.type(screen.getByLabelText('Login'), `  ${LOGIN_ADMIN.toUpperCase()}  `)
    await user.type(screen.getByLabelText('Senha'), SENHA_EXEMPLO)
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('heading', { name: 'Olá!' })).toBeInTheDocument()
  })

  it('restaura a sessão ao abrir o app: quem já está logado vai direto ao Início, sem passar pelo login', async () => {
    await renderizarApp('/login')
    expect(await screen.findByRole('heading', { name: 'Olá!' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Acesso ao Sistema' })).not.toBeInTheDocument()
  })

  it('"Alterar senha" no login leva ao formulário de troca depois de entrar', async () => {
    const repos = criarReposDeTeste()
    const { user } = await renderizarApp('/login', { logado: false, repos })

    await user.click(await screen.findByRole('link', { name: 'Alterar senha' }))
    expect(await screen.findByText(/Entre com seu login e a senha atual para abrir/)).toBeInTheDocument()
    await entrarPelaTela(user, LOGIN_ADMIN, SENHA_EXEMPLO)

    const painel = await screen.findByRole('region', { name: 'Alterar senha' })
    await user.type(within(painel).getByLabelText('Senha atual'), 'errada')
    await user.type(within(painel).getByLabelText('Nova senha'), 'nova-senha-1')
    await user.type(within(painel).getByLabelText('Confirmar nova senha'), 'nova-senha-1')
    await user.click(within(painel).getByRole('button', { name: 'Salvar' }))
    expect(await within(painel).findByText('Senha atual incorreta')).toBeInTheDocument()

    await user.clear(within(painel).getByLabelText('Senha atual'))
    await user.type(within(painel).getByLabelText('Senha atual'), SENHA_EXEMPLO)
    await user.click(within(painel).getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Senha alterada.')).toBeInTheDocument()

    // A nova senha passa a valer no mock.
    await repos.auth.logout()
    await expect(repos.auth.login(LOGIN_ADMIN, SENHA_EXEMPLO)).rejects.toThrow('Login ou senha incorretos.')
    await expect(repos.auth.login(LOGIN_ADMIN, 'nova-senha-1')).resolves.toMatchObject({ id: 1 })
  })

  it('um 401 durante o uso volta ao login avisando que a sessão expirou', async () => {
    const repos = criarReposDeTeste()
    repos.resumo.obter = async () => {
      throw new NaoAutenticadoError()
    }
    // act assíncrono: a rejeição chega numa microtarefa logo após o render.
    await act(async () => {
      await renderizarApp('/', { repos })
    })

    expect(await screen.findByText('Sua sessão expirou. Entre novamente para continuar.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Acesso ao Sistema' })).toBeInTheDocument()
  })

  it('se o servidor não responde ao conferir a sessão, mostra o erro e deixa tentar de novo', async () => {
    const repos = criarReposDeTeste()
    const original = repos.auth.obterSessao
    let falhar = true
    repos.auth.obterSessao = async () => {
      if (falhar) throw new ErroInesperado('Sem conexão com o servidor.')
      return original()
    }
    const { user } = await renderizarApp('/', { repos })

    expect(await screen.findByText('Sem conexão com o servidor.')).toBeInTheDocument()
    falhar = false
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('heading', { name: 'Olá!' })).toBeInTheDocument()
  })
})

describe('Início', () => {
  it('mostra comissões previstas = recebidas + pendentes e as últimas vendas', async () => {
    const { repos } = await renderizarApp('/')
    await screen.findByRole('heading', { name: 'Olá!' })

    const resumo = await repos.resumo.obter()
    const previstas = Math.round((resumo.totalPendente + resumo.totalRecebido) * 100) / 100
    // O Testing Library normaliza o espaço não separável do texto da tela, mas não o do texto esperado.
    const formatado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
      .format(previstas)
      .replace(/\s/g, ' ')
    const regiao = screen.getByRole('region', { name: 'Resumo das comissões' })
    expect(await within(regiao).findByText(formatado)).toBeInTheDocument()

    const tabela = await screen.findByRole('table', { name: 'As 5 vendas mais recentes' })
    expect(within(tabela).getAllByRole('row')).toHaveLength(6)
  })
})

describe('Produtos e Materiais', () => {
  it('valida e cadastra um produto com categoria, fornecedor e foto', async () => {
    const { user, repos } = await renderizarApp('/produtos/novo')
    await screen.findByRole('heading', { name: 'Novo Produto' })

    await user.click(screen.getByRole('button', { name: 'Salvar Produto' }))
    expect(await screen.findByText('Escolha uma foto do produto')).toBeInTheDocument()
    expect(screen.getByText('Informe o nome do produto')).toBeInTheDocument()
    expect(screen.getByText('Informe a categoria')).toBeInTheDocument()
    expect(screen.getByText('Informe o fornecedor')).toBeInTheDocument()

    await user.upload(
      screen.getByLabelText(/Foto do produto/, { selector: 'input' }),
      new File(['png'], 'headset.png', { type: 'image/png' }),
    )
    await user.type(screen.getByRole('textbox', { name: 'Nome' }), 'Headset Gamer')
    await user.type(screen.getByRole('combobox', { name: 'Categoria' }), 'Acessórios')
    await user.type(screen.getByRole('combobox', { name: 'Fornecedor' }), 'HyperX')
    await user.type(screen.getByRole('textbox', { name: 'Preço (R$)' }), '450')
    await user.type(screen.getByRole('textbox', { name: 'Comissão (%)' }), '4')
    expect(screen.getByText(/Você ganha R\$\s18,00 por unidade/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar Produto' }))

    expect(await screen.findByRole('heading', { name: 'Produtos e Materiais' })).toBeInTheDocument()
    expect((await repos.produtos.listar()).find((p) => p.nome === 'Headset Gamer')).toMatchObject({
      categoria: 'Acessórios',
      fornecedor: 'HyperX',
      preco: 450,
      percentualComissao: 4,
      ativo: true,
    })
  })

  it('busca por fornecedor e exclui um produto após confirmar', async () => {
    const { user, repos } = await renderizarApp('/produtos')
    const tabela = await screen.findByRole('table', { name: 'Produtos e materiais cadastrados' })
    expect(within(tabela).getAllByRole('row')).toHaveLength(6)

    await user.type(screen.getByRole('searchbox', { name: 'Buscar produto' }), 'logitech')
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(2))
    expect(within(tabela).getByText('Mouse Sem Fio')).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar produto' }))
    await user.click(within(tabela).getByRole('button', { name: 'Excluir Notebook Dell Inspiron' }))
    const dialogo = await screen.findByRole('alertdialog', { name: 'Confirmar exclusão?' })
    expect(within(dialogo).getByText('Notebook Dell Inspiron')).toHaveProperty('tagName', 'STRONG')
    expect(within(dialogo).getByText(/Essa ação não poderá ser desfeita/)).toBeInTheDocument()
    await user.click(within(dialogo).getByRole('button', { name: 'Excluir' }))

    expect(await screen.findByText('Notebook Dell Inspiron foi excluído.')).toBeInTheDocument()
    await waitFor(() => expect(within(tabela).queryByText('Notebook Dell Inspiron')).not.toBeInTheDocument())
    expect((await repos.produtos.listar()).find((p) => p.id === 1)?.ativo).toBe(false)
  })

  it('mostra no campo o erro de nome repetido devolvido pela API', async () => {
    const { user } = await renderizarApp('/produtos/novo')
    await screen.findByRole('heading', { name: 'Novo Produto' })

    await user.upload(
      screen.getByLabelText(/Foto do produto/, { selector: 'input' }),
      new File(['png'], 'm.png', { type: 'image/png' }),
    )
    await user.type(screen.getByRole('textbox', { name: 'Nome' }), 'Mouse Sem Fio')
    await user.type(screen.getByRole('combobox', { name: 'Categoria' }), 'Informática')
    await user.type(screen.getByRole('combobox', { name: 'Fornecedor' }), 'Logitech')
    await user.type(screen.getByRole('textbox', { name: 'Preço (R$)' }), '100')
    await user.type(screen.getByRole('textbox', { name: 'Comissão (%)' }), '5')
    await user.click(screen.getByRole('button', { name: 'Salvar Produto' }))

    expect(await screen.findByText('Já existe um produto com esse nome')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('Comissões', () => {
  it('filtra por fornecedor ao clicar em Buscar e recalcula os totais', async () => {
    const { user, repos } = await renderizarApp('/comissoes')
    await screen.findByRole('heading', { name: 'Comissões' })
    const tabela = await screen.findByRole('table', { name: /Comissões do filtro atual/ })
    await waitFor(() => expect(within(tabela).getAllByRole('row').length).toBeGreaterThan(2))

    await escolherOpcao(user, 'Fornecedor', 'Flexform')
    // Só vale depois de "Buscar".
    expect(within(tabela).getAllByText('Dell').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    const daFlexform = await repos.vendas.listar({ fornecedor: 'Flexform' })
    await waitFor(() => {
      const linhas = within(screen.getByRole('table', { name: /Comissões do filtro atual/ })).getAllByRole('row')
      expect(linhas).toHaveLength(Math.min(daFlexform.length, 10) + 1)
    })
    const corpo = within(screen.getByRole('table', { name: /Comissões do filtro atual/ }))
    expect(corpo.queryByText('Dell')).not.toBeInTheDocument()

    const totalPrevisto = daFlexform.reduce((s, v) => s + Math.round(v.comissao.valor * 100), 0) / 100
    const totais = screen.getByRole('region', { name: 'Totais do filtro' })
    const cartaoPrevisto = within(totais).getByText('Total previsto').closest('[data-slot="card"]') as HTMLElement
    const esperado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalPrevisto)
    expect(cartaoPrevisto).toHaveTextContent(esperado.replace(/\s/g, ' '))
  })

  it('aplica período, produto e status vindos da URL', async () => {
    const { repos } = await renderizarApp('/comissoes?de=2025-04-01&ate=2025-04-30&produto=1')
    const tabela = await screen.findByRole('table', { name: /Comissões do filtro atual/ })
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(2))
    expect(within(tabela).getByText('10/04/2025')).toBeInTheDocument()
    expect(within(tabela).getByText(moeda('125,00'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Período 01\/04\/2025 - 30\/04\/2025/ })).toBeInTheDocument()
    expect(await repos.vendas.listar({ de: '2025-04-01', ate: '2025-04-30' })).toHaveLength(5)
  })

  it('abre os detalhes e marca a comissão como recebida', async () => {
    const { user, repos } = await renderizarApp('/comissoes?de=2025-04-09&ate=2025-04-09')
    const tabela = await screen.findByRole('table', { name: /Comissões do filtro atual/ })
    await user.click(await within(tabela).findByRole('link', { name: /Mouse Sem Fio/ }))

    expect(await screen.findByRole('heading', { name: 'Detalhes da Comissão' })).toBeInTheDocument()
    expect(await screen.findByText('Logitech')).toBeInTheDocument()
    expect(screen.getByText('Aguardando pagamento')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Marcar como recebida' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Marcar comissão como recebida' })
    const data = within(dialogo).getByLabelText('Data do recebimento')
    await user.clear(data)
    await user.type(data, '2025-04-30')
    await user.click(within(dialogo).getByRole('button', { name: 'Marcar como recebida' }))

    expect(await screen.findByText('Comissão marcada como recebida.')).toBeInTheDocument()
    expect(await screen.findByText('30/04/2025')).toBeInTheDocument()
    const venda = (await repos.vendas.listar({ de: '2025-04-09', ate: '2025-04-09' }))[0]
    expect(venda?.comissao).toMatchObject({ status: 'RECEBIDA', dataRecebimento: '2025-04-30' })

    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('heading', { name: 'Comissões' })).toBeInTheDocument()
  })
})

describe('Histórico', () => {
  it('pagina de 10 em 10', async () => {
    const { user, repos } = await renderizarApp('/historico')
    const tabela = await screen.findByRole('table', { name: 'Vendas e comissões do filtro atual' })
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(11))
    const total = (await repos.vendas.listar()).length
    const paginas = Math.ceil(total / 10)
    expect(screen.getByText(new RegExp(`página 1 de ${paginas}`))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Página 2' }))
    expect(await screen.findByText(new RegExp(`página 2 de ${paginas}`))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page')
  })
})

describe('Relatórios', () => {
  it('gera o relatório por fornecedor com os filtros', async () => {
    const { user } = await renderizarApp('/relatorios')
    await screen.findByRole('heading', { name: 'Relatórios' })

    await escolherOpcao(user, 'Status', 'Pendente')
    await user.click(screen.getByRole('button', { name: /Relatório por Fornecedor/ }))
    await user.click(screen.getByRole('button', { name: 'Gerar Relatório' }))

    const relatorio = await screen.findByRole('region', { name: 'Relatório por Fornecedor' })
    expect(within(relatorio).getByText('Todo o período · Pendente')).toBeInTheDocument()
    const tabela = await within(relatorio).findByRole('table', { name: 'Desempenho por fornecedor' })
    const nomes = within(tabela)
      .getAllByRole('row')
      .slice(1, -1)
      .map((l) => l.querySelector('td')?.textContent)
    expect(nomes.length).toBeGreaterThan(0)
    expect(within(relatorio).getByRole('button', { name: 'Baixar CSV' })).toBeInTheDocument()
  })
})

describe('Configurações', () => {
  it('salva o nome do perfil e mostra no menu do usuário', async () => {
    const { user } = await renderizarApp('/configuracoes/perfil')
    const painel = await screen.findByRole('region', { name: 'Perfil' })
    const nome = within(painel).getByLabelText('Nome')
    await user.clear(nome)
    await user.type(nome, 'Bruno Esteves')
    await user.click(within(painel).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Perfil atualizado.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Menu do usuário Bruno Esteves' })).toBeInTheDocument()
  })

  it('guarda as preferências de notificação', async () => {
    const { user, repos } = await renderizarApp('/configuracoes/notificacoes')
    const chave = await screen.findByRole('switch', { name: 'Aviso de comissões pendentes' })
    expect(chave).not.toBeChecked()
    await user.click(chave)
    expect(chave).toBeChecked()
    expect(repos.preferencias.carregar().avisoPendentesNoInicio).toBe(true)

    await user.click(screen.getAllByRole('link', { name: 'Início' })[0]!)
    expect(await screen.findByText(/comissões pendentes\./)).toBeInTheDocument()
  })
})
