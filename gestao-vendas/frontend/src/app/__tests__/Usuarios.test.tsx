import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TrocaDeSenhaObrigatoriaError } from '@/domain'
import { SENHA_EXEMPLO } from '@/infrastructure'
import {
  LOGIN_ADMIN,
  LOGIN_VENDEDORA,
  criarReposDeTeste,
  entrarPelaTela,
  escolherOpcao,
  renderizarApp,
} from './renderizarApp'

const PROVISORIA = 'provisoria1'

/** Cria o usuário pelo admin e deixa o repositório sem sessão, como no primeiro acesso da pessoa. */
async function repoComUsuarioNovo() {
  const repos = criarReposDeTeste()
  await repos.auth.login(LOGIN_ADMIN, SENHA_EXEMPLO)
  await repos.usuarios.criar({ nome: 'Carlos Lima', login: 'carlos', papel: 'VENDEDOR', senha: PROVISORIA })
  await repos.auth.logout()
  return repos
}

describe('Troca obrigatória de senha', () => {
  it('quem entra com senha provisória cai na tela de troca, sem menu, e só depois acessa o app', async () => {
    const repos = await repoComUsuarioNovo()
    const { user } = await renderizarApp('/', { logado: false, repos })

    await entrarPelaTela(user, 'carlos', PROVISORIA)

    expect(await screen.findByRole('heading', { name: 'Troque sua senha' })).toBeInTheDocument()
    // Sem navegação: nada além da troca (ou sair) funcionaria.
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Olá!' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Senha atual'), PROVISORIA)
    await user.type(screen.getByLabelText('Nova senha'), 'senha-definitiva')
    await user.type(screen.getByLabelText('Confirmar nova senha'), 'senha-definitiva')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('heading', { name: 'Olá!' })).toBeInTheDocument()
    await repos.auth.logout()
    await expect(repos.auth.login('carlos', 'senha-definitiva')).resolves.toMatchObject({ deveTrocarSenha: false })
  })

  it('mostra no campo o erro da senha atual errada e valida a nova senha', async () => {
    const repos = await repoComUsuarioNovo()
    const { user } = await renderizarApp('/', { logado: false, repos })
    await entrarPelaTela(user, 'carlos', PROVISORIA)
    await screen.findByRole('heading', { name: 'Troque sua senha' })

    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Informe a senha atual')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Senha atual'), 'errada')
    await user.type(screen.getByLabelText('Nova senha'), 'abc')
    await user.type(screen.getByLabelText('Confirmar nova senha'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('A nova senha deve ter pelo menos 6 caracteres')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Nova senha'))
    await user.clear(screen.getByLabelText('Confirmar nova senha'))
    await user.type(screen.getByLabelText('Nova senha'), 'senha-definitiva')
    await user.type(screen.getByLabelText('Confirmar nova senha'), 'senha-definitiva')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Senha atual incorreta')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Troque sua senha' })).toBeInTheDocument()
  })

  it('permite sair da conta sem trocar a senha', async () => {
    const repos = await repoComUsuarioNovo()
    const { user } = await renderizarApp('/', { logado: false, repos })
    await entrarPelaTela(user, 'carlos', PROVISORIA)
    await screen.findByRole('heading', { name: 'Troque sua senha' })

    await user.click(screen.getByRole('button', { name: 'Sair da conta' }))

    expect(await screen.findByRole('heading', { name: 'Acesso ao Sistema' })).toBeInTheDocument()
    await expect(repos.auth.obterSessao()).rejects.toThrow()
  })

  it('ao reabrir o app com a sessão provisória, restaura a sessão, pede a troca e volta à tela pedida', async () => {
    const repos = await repoComUsuarioNovo()
    await repos.auth.login('carlos', PROVISORIA)
    const { user } = await renderizarApp('/historico', { logado: false, repos })

    expect(await screen.findByRole('heading', { name: 'Troque sua senha' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Senha atual'), PROVISORIA)
    await user.type(screen.getByLabelText('Nova senha'), 'senha-definitiva')
    await user.type(screen.getByLabelText('Confirmar nova senha'), 'senha-definitiva')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('heading', { name: 'Histórico' })).toBeInTheDocument()
  })

  it('um 403 TROCA_DE_SENHA_OBRIGATORIA no meio do uso leva à tela de troca', async () => {
    const repos = criarReposDeTeste()
    repos.resumo.obter = async () => {
      throw new TrocaDeSenhaObrigatoriaError()
    }
    await renderizarApp('/', { repos })

    expect(await screen.findByRole('heading', { name: 'Troque sua senha' })).toBeInTheDocument()
  })

  it('quem não tem senha provisória não fica preso na tela de troca', async () => {
    await renderizarApp('/trocar-senha')
    expect(await screen.findByRole('heading', { name: 'Olá!' })).toBeInTheDocument()
  })
})

describe('Configurações > Usuários: restrição ao administrador', () => {
  it('o vendedor não vê o item no menu e, pela URL, volta ao Perfil sem consultar a lista de usuários', async () => {
    const repos = criarReposDeTeste()
    const listar = vi.spyOn(repos.usuarios, 'listar')
    await renderizarApp('/configuracoes/usuarios', { repos, como: LOGIN_VENDEDORA })

    expect(await screen.findByRole('region', { name: 'Perfil' })).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Seções de configurações' })
    expect(within(menu).queryByRole('link', { name: 'Usuários' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Usuários' })).not.toBeInTheDocument()
    expect(listar).not.toHaveBeenCalled()
  })

  it('o administrador vê o item e a lista de usuários', async () => {
    await renderizarApp('/configuracoes/perfil')
    const menu = await screen.findByRole('navigation', { name: 'Seções de configurações' })
    expect(within(menu).getByRole('link', { name: 'Usuários' })).toBeInTheDocument()
  })

  it('o perfil mostra login e papel de quem está logado', async () => {
    await renderizarApp('/configuracoes/perfil', { como: LOGIN_VENDEDORA })
    const painel = await screen.findByRole('region', { name: 'Perfil' })
    expect(within(painel).getByText(LOGIN_VENDEDORA)).toBeInTheDocument()
    expect(within(painel).getByText('Vendedor')).toBeInTheDocument()
  })
})

async function abrirUsuarios(opcoes: { repos?: ReturnType<typeof criarReposDeTeste> } = {}) {
  const app = await renderizarApp('/configuracoes/usuarios', opcoes)
  const painel = await screen.findByRole('region', { name: 'Usuários' })
  const tabela = await within(painel).findByRole('table', { name: 'Usuários cadastrados' })
  return { ...app, painel, tabela }
}

const linhaDe = (tabela: HTMLElement, nome: string) =>
  within(tabela).getByRole('row', { name: new RegExp(nome) })

describe('Configurações > Usuários: gestão pelo administrador', () => {
  it('lista os usuários com papel e situação e identifica a própria conta', async () => {
    const { tabela } = await abrirUsuarios()

    expect(within(tabela).getAllByRole('row')).toHaveLength(3)
    const bruno = linhaDe(tabela, 'Bruno Moreira')
    expect(within(bruno).getByText('(você)')).toBeInTheDocument()
    expect(within(bruno).getByText('Administrador')).toBeInTheDocument()
    expect(within(bruno).getByText('Ativo')).toBeInTheDocument()
    expect(within(linhaDe(tabela, 'Ana Souza')).getByText('Vendedor')).toBeInTheDocument()
  })

  it('busca por nome ou login e filtra por papel e por situação', async () => {
    const { user, painel, tabela } = await abrirUsuarios()

    await user.type(within(painel).getByRole('searchbox', { name: 'Buscar usuário' }), 'souza')
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(2))
    expect(within(tabela).getByText('Ana Souza')).toBeInTheDocument()

    await user.clear(within(painel).getByRole('searchbox', { name: 'Buscar usuário' }))
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(3))

    await escolherOpcao(user, 'Papel', 'Administrador')
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(2))
    expect(within(tabela).getByText('Bruno Moreira')).toBeInTheDocument()

    await escolherOpcao(user, 'Situação', 'Desativados')
    expect(await within(painel).findByText('Nenhum usuário encontrado')).toBeInTheDocument()
    await user.click(within(painel).getByRole('button', { name: 'Limpar filtros' }))
    expect(await within(painel).findByRole('table', { name: 'Usuários cadastrados' })).toBeInTheDocument()
  })

  it('cadastra um usuário com senha provisória, validando os campos e mostrando o erro de login em uso', async () => {
    const { user, repos, painel } = await abrirUsuarios()
    await user.click(within(painel).getByRole('button', { name: 'Novo usuário' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Novo usuário' })

    await user.click(within(dialogo).getByRole('button', { name: 'Cadastrar usuário' }))
    expect(await within(dialogo).findByText('Informe o nome (pelo menos 2 letras)')).toBeInTheDocument()
    expect(within(dialogo).getByText('A senha deve ter pelo menos 6 caracteres')).toBeInTheDocument()
    expect(within(dialogo).getAllByText(/Use de 3 a 40 caracteres/).length).toBeGreaterThan(0)

    await user.type(within(dialogo).getByLabelText('Nome'), 'Outra Ana')
    await user.type(within(dialogo).getByLabelText('Login'), LOGIN_VENDEDORA)
    await user.type(within(dialogo).getByLabelText('Senha provisória'), PROVISORIA)
    await user.click(within(dialogo).getByRole('button', { name: 'Cadastrar usuário' }))
    // O erro de campo vem da API (mock) e aparece no campo certo.
    expect(await within(dialogo).findByText('Este login já está em uso')).toBeInTheDocument()
    expect(within(dialogo).getByLabelText('Login')).toHaveAttribute('aria-invalid', 'true')

    await user.clear(within(dialogo).getByLabelText('Login'))
    await user.type(within(dialogo).getByLabelText('Login'), '  Carlos.Lima ')
    await escolherOpcao(user, 'Papel', 'Administrador')
    await user.click(within(dialogo).getByRole('button', { name: 'Cadastrar usuário' }))

    expect(await screen.findByText('Outra Ana foi cadastrado.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Novo usuário' })).not.toBeInTheDocument()
    const tabela = await within(painel).findByRole('table', { name: 'Usuários cadastrados' })
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(4))
    const nova = linhaDe(tabela, 'Outra Ana')
    expect(within(nova).getByText('carlos.lima')).toBeInTheDocument()
    expect(within(nova).getByText('Administrador')).toBeInTheDocument()
    expect(within(nova).getByText('Senha provisória')).toBeInTheDocument()
    expect((await repos.usuarios.listar({ busca: 'carlos.lima' }))[0]).toMatchObject({ deveTrocarSenha: true })
  })

  it('edita nome, login e papel; no próprio usuário o papel fica desabilitado', async () => {
    const { user, repos, tabela } = await abrirUsuarios()

    await user.click(within(linhaDe(tabela, 'Bruno Moreira')).getByRole('button', { name: 'Editar Bruno Moreira' }))
    let dialogo = await screen.findByRole('dialog', { name: 'Editar usuário' })
    expect(within(dialogo).getByRole('combobox', { name: 'Papel' })).toBeDisabled()
    expect(within(dialogo).getByText('Você não pode alterar o seu próprio papel.')).toBeInTheDocument()
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(within(linhaDe(tabela, 'Ana Souza')).getByRole('button', { name: 'Editar Ana Souza' }))
    dialogo = await screen.findByRole('dialog', { name: 'Editar usuário' })
    expect(within(dialogo).getByLabelText('Nome')).toHaveValue('Ana Souza')
    expect(within(dialogo).getByLabelText('Login')).toHaveValue(LOGIN_VENDEDORA)
    const nome = within(dialogo).getByLabelText('Nome')
    await user.clear(nome)
    await user.type(nome, 'Ana Souza Lima')
    await escolherOpcao(user, 'Papel', 'Administrador')
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Ana Souza Lima foi atualizado.')).toBeInTheDocument()
    expect((await repos.usuarios.listar({ busca: 'lima' }))[0]).toMatchObject({ papel: 'ADMIN', login: LOGIN_VENDEDORA })
    expect(await within(await screen.findByRole('table', { name: 'Usuários cadastrados' })).findByText('Ana Souza Lima')).toBeInTheDocument()
  })

  it('ao editar a própria conta, o menu do usuário mostra o novo nome sem recarregar', async () => {
    const { user, tabela } = await abrirUsuarios()

    await user.click(within(linhaDe(tabela, 'Bruno Moreira')).getByRole('button', { name: 'Editar Bruno Moreira' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Editar usuário' })
    const nome = within(dialogo).getByLabelText('Nome')
    await user.clear(nome)
    await user.type(nome, 'Bruno Esteves')
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByRole('button', { name: 'Menu do usuário Bruno Esteves' })).toBeInTheDocument()
  })

  it('não deixa desativar a própria conta, mas desativa e reativa outro usuário pedindo confirmação', async () => {
    const { user, repos, tabela } = await abrirUsuarios()

    expect(
      within(linhaDe(tabela, 'Bruno Moreira')).getByRole('button', { name: /Desativar Bruno Moreira/ }),
    ).toBeDisabled()

    await user.click(within(linhaDe(tabela, 'Ana Souza')).getByRole('button', { name: 'Desativar Ana Souza' }))
    let confirmacao = await screen.findByRole('alertdialog', { name: 'Desativar usuário?' })
    expect(within(confirmacao).getByText(/continuam salvos/)).toBeInTheDocument()
    // Cancelar não muda nada.
    await user.click(within(confirmacao).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect((await repos.usuarios.listar({ busca: 'ana' }))[0]?.ativo).toBe(true)

    await user.click(within(linhaDe(tabela, 'Ana Souza')).getByRole('button', { name: 'Desativar Ana Souza' }))
    confirmacao = await screen.findByRole('alertdialog', { name: 'Desativar usuário?' })
    await user.click(within(confirmacao).getByRole('button', { name: 'Desativar' }))
    expect(await screen.findByText('Ana Souza foi desativado.')).toBeInTheDocument()
    expect((await repos.usuarios.listar({ busca: 'ana' }))[0]?.ativo).toBe(false)
    await waitFor(() => expect(within(linhaDe(tabela, 'Ana Souza')).getByText('Desativado')).toBeInTheDocument())

    await user.click(within(linhaDe(tabela, 'Ana Souza')).getByRole('button', { name: 'Reativar Ana Souza' }))
    confirmacao = await screen.findByRole('alertdialog', { name: 'Reativar usuário?' })
    await user.click(within(confirmacao).getByRole('button', { name: 'Reativar' }))
    expect(await screen.findByText('Ana Souza foi reativado.')).toBeInTheDocument()
    expect((await repos.usuarios.listar({ busca: 'ana' }))[0]?.ativo).toBe(true)
  })

  it('redefine a senha com confirmação e a pessoa precisa trocá-la no próximo acesso', async () => {
    const { user, repos, tabela } = await abrirUsuarios()
    await user.click(within(linhaDe(tabela, 'Ana Souza')).getByRole('button', { name: 'Redefinir senha de Ana Souza' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Redefinir senha' })

    await user.type(within(dialogo).getByLabelText('Senha provisória'), PROVISORIA)
    await user.type(within(dialogo).getByLabelText('Confirmar senha provisória'), 'diferente')
    await user.click(within(dialogo).getByRole('button', { name: 'Redefinir senha' }))
    expect(await within(dialogo).findByText('As senhas não conferem')).toBeInTheDocument()

    await user.clear(within(dialogo).getByLabelText('Confirmar senha provisória'))
    await user.type(within(dialogo).getByLabelText('Confirmar senha provisória'), PROVISORIA)
    await user.click(within(dialogo).getByRole('button', { name: 'Redefinir senha' }))

    expect(await screen.findByText('Senha de Ana Souza redefinida.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Redefinir senha' })).not.toBeInTheDocument())
    // A lista recarrega e já mostra que a senha é provisória.
    expect(await within(linhaDe(tabela, 'Ana Souza')).findByText('Senha provisória')).toBeInTheDocument()
    await repos.auth.logout()
    await expect(repos.auth.login(LOGIN_VENDEDORA, SENHA_EXEMPLO)).rejects.toThrow()
    await expect(repos.auth.login(LOGIN_VENDEDORA, PROVISORIA)).resolves.toMatchObject({ deveTrocarSenha: true })
  })

  it('ao redefinir a própria senha, a sessão acaba e o próximo acesso pede a troca', async () => {
    const { user, repos, tabela } = await abrirUsuarios()
    await user.click(within(linhaDe(tabela, 'Bruno Moreira')).getByRole('button', { name: 'Redefinir senha de Bruno Moreira' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Redefinir senha' })

    await user.type(within(dialogo).getByLabelText('Senha provisória'), PROVISORIA)
    await user.type(within(dialogo).getByLabelText('Confirmar senha provisória'), PROVISORIA)
    await user.click(within(dialogo).getByRole('button', { name: 'Redefinir senha' }))

    expect(await screen.findByRole('heading', { name: 'Acesso ao Sistema' })).toBeInTheDocument()
    expect(await screen.findByText(/Entre de novo com a senha provisória/)).toBeInTheDocument()
    await expect(repos.auth.obterSessao()).rejects.toThrow()
  })

  it('mostra o erro e deixa tentar de novo quando a lista não carrega', async () => {
    const repos = criarReposDeTeste()
    const original = repos.usuarios.listar.bind(repos.usuarios)
    let falhar = true
    repos.usuarios.listar = async (filtro) => {
      if (falhar) throw new Error('falha')
      return original(filtro)
    }
    const { user } = await renderizarApp('/configuracoes/usuarios', { repos })

    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    falhar = false
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('table', { name: 'Usuários cadastrados' })).toBeInTheDocument()
  })
})
