import { describe, expect, it } from 'vitest'
import {
  AcessoNegadoError,
  CredenciaisInvalidasError,
  ErroInesperado,
  NaoAutenticadoError,
  NaoEncontradoError,
  TrocaDeSenhaObrigatoriaError,
  ValidacaoError,
  type Repositorios,
} from '@/domain'
import { baseExemplo, SENHA_EXEMPLO, USUARIO_EXEMPLO, VENDEDORA_EXEMPLO } from './dadosExemplo'
import { createMockRepositorios } from './mockRepositorios'

const HOJE = new Date(2026, 9, 25)
const ADMIN = USUARIO_EXEMPLO.login
const ANA = VENDEDORA_EXEMPLO.login

function criar(): Repositorios {
  return createMockRepositorios({ latenciaMs: 0, base: baseExemplo(HOJE) })
}

async function como(repos: Repositorios, login: string) {
  await repos.auth.logout()
  return repos.auth.login(login, SENHA_EXEMPLO)
}

const FOTO = new File(['x'], 'foto.png', { type: 'image/png' })

describe('mock: acesso', () => {
  it('login por login e senha; não diferencia maiúsculas no login e nunca devolve a senha', async () => {
    const repos = criar()
    const usuario = await repos.auth.login('  ADMIN ', SENHA_EXEMPLO)
    expect(usuario).toMatchObject({ id: 1, login: 'admin', papel: 'ADMIN', ativo: true, deveTrocarSenha: false })
    expect(usuario).not.toHaveProperty('senha')
    await expect(repos.auth.obterSessao()).resolves.toMatchObject({ id: 1 })
  })

  it('login inexistente, senha errada e usuário desativado dão a mesma resposta', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    const carlos = await repos.usuarios.criar({ nome: 'Carlos', login: 'carlos', papel: 'VENDEDOR', senha: 'provisoria' })
    await repos.usuarios.desativar(carlos.id)
    await repos.auth.logout()

    for (const [login, senha] of [
      ['fantasma', SENHA_EXEMPLO],
      [ADMIN, 'errada'],
      ['carlos', 'provisoria'],
    ] as const) {
      const erro = await repos.auth.login(login, senha).catch((e: unknown) => e)
      expect(erro).toBeInstanceOf(CredenciaisInvalidasError)
      expect((erro as Error).message).toBe('Login ou senha incorretos.')
    }
  })

  it('5 senhas erradas seguidas bloqueiam o login, até com a senha certa', async () => {
    const repos = criar()
    for (let i = 0; i < 5; i++) await expect(repos.auth.login(ANA, 'errada')).rejects.toBeInstanceOf(CredenciaisInvalidasError)
    const erro = await repos.auth.login(ANA, SENHA_EXEMPLO).catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ErroInesperado)
    expect((erro as Error).message).toMatch(/Muitas tentativas/)
  })

  it('sem sessão, tudo responde 401 (NaoAutenticadoError)', async () => {
    const repos = criar()
    await expect(repos.auth.obterSessao()).rejects.toBeInstanceOf(NaoAutenticadoError)
    await expect(repos.vendas.listar()).rejects.toBeInstanceOf(NaoAutenticadoError)
    await expect(repos.usuarios.listar()).rejects.toBeInstanceOf(NaoAutenticadoError)
  })

  it('senha provisória: o resto responde 403 TROCA_DE_SENHA_OBRIGATORIA até a troca; perfil e troca passam', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    await repos.usuarios.criar({ nome: 'Carlos Lima', login: 'carlos', papel: 'VENDEDOR', senha: 'provisoria' })
    await repos.auth.logout()

    await expect(repos.auth.login('carlos', 'provisoria')).resolves.toMatchObject({ deveTrocarSenha: true })
    await expect(repos.auth.obterSessao()).resolves.toMatchObject({ login: 'carlos', deveTrocarSenha: true })
    await expect(repos.vendas.listar()).rejects.toBeInstanceOf(TrocaDeSenhaObrigatoriaError)
    await expect(repos.produtos.listar()).rejects.toBeInstanceOf(TrocaDeSenhaObrigatoriaError)
    await expect(repos.auth.atualizarPerfil('Carlos L.')).rejects.toBeInstanceOf(TrocaDeSenhaObrigatoriaError)

    await expect(repos.auth.alterarSenha('provisoria', 'provisoria')).rejects.toMatchObject({
      campos: { novaSenha: 'A nova senha deve ser diferente da atual' },
    })
    await expect(repos.auth.alterarSenha('errada', 'senha-nova')).rejects.toMatchObject({
      campos: { senhaAtual: 'Senha atual incorreta' },
    })
    await repos.auth.alterarSenha('provisoria', 'senha-nova')

    await expect(repos.auth.obterSessao()).resolves.toMatchObject({ deveTrocarSenha: false })
    await expect(repos.vendas.listar()).resolves.toEqual([])
  })
})

describe('mock: gestão de usuários', () => {
  it('só o admin acessa; o vendedor recebe 403 (AcessoNegadoError)', async () => {
    const repos = criar()
    await como(repos, ANA)
    await expect(repos.usuarios.listar()).rejects.toBeInstanceOf(AcessoNegadoError)
    await expect(repos.usuarios.criar({ nome: 'X Y', login: 'xy1', papel: 'ADMIN', senha: '123456' })).rejects.toBeInstanceOf(
      AcessoNegadoError,
    )
    await expect(repos.usuarios.desativar(1)).rejects.toBeInstanceOf(AcessoNegadoError)
    await expect(repos.usuarios.redefinirSenha(1, '123456')).rejects.toBeInstanceOf(AcessoNegadoError)
  })

  it('lista ordenada por nome com busca, papel e situação', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    expect((await repos.usuarios.listar()).map((u) => u.login)).toEqual(['ana', 'admin'])
    expect((await repos.usuarios.listar({ busca: 'SOUZA' })).map((u) => u.login)).toEqual(['ana'])
    expect((await repos.usuarios.listar({ papel: 'ADMIN' })).map((u) => u.login)).toEqual(['admin'])
    expect(await repos.usuarios.listar({ ativo: false })).toEqual([])
  })

  it('cria com login normalizado, senha provisória e erros por campo', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)

    const novo = await repos.usuarios.criar({ nome: ' Carlos Lima ', login: ' Carlos.Lima ', papel: 'VENDEDOR', senha: 'provisoria' })
    expect(novo).toMatchObject({ nome: 'Carlos Lima', login: 'carlos.lima', papel: 'VENDEDOR', ativo: true, deveTrocarSenha: true })

    await expect(repos.usuarios.criar({ nome: 'Outro', login: 'CARLOS.LIMA', papel: 'VENDEDOR', senha: 'provisoria' })).rejects.toMatchObject({
      campos: { login: 'Este login já está em uso' },
    })
    const erro = await repos.usuarios.criar({ nome: 'A', login: 'a b', papel: 'VENDEDOR', senha: '123' }).catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ValidacaoError)
    expect(Object.keys((erro as ValidacaoError).campos)).toEqual(['nome', 'login'])
    await expect(repos.usuarios.criar({ nome: 'Valido', login: 'valido', papel: 'VENDEDOR', senha: '123' })).rejects.toMatchObject({
      campos: { senha: 'A senha deve ter pelo menos 6 caracteres' },
    })
  })

  it('edita nome, login e papel; o login continua único', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    const editada = await repos.usuarios.atualizar(2, { nome: 'Ana Souza Lima', login: 'ana.lima', papel: 'VENDEDOR' })
    expect(editada).toMatchObject({ nome: 'Ana Souza Lima', login: 'ana.lima' })
    await expect(repos.usuarios.atualizar(2, { nome: 'Ana', login: ADMIN, papel: 'VENDEDOR' })).rejects.toMatchObject({
      campos: { login: 'Este login já está em uso' },
    })
    await expect(repos.usuarios.atualizar(99, { nome: 'Ana', login: 'ana', papel: 'VENDEDOR' })).rejects.toBeInstanceOf(NaoEncontradoError)
  })

  it('o admin não desativa nem rebaixa a si mesmo, e sempre sobra um admin ativo', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    await expect(repos.usuarios.desativar(1)).rejects.toMatchObject({
      campos: { ativo: 'Você não pode desativar nem rebaixar a sua própria conta' },
    })
    await expect(repos.usuarios.atualizar(1, { nome: 'Bruno', login: ADMIN, papel: 'VENDEDOR' })).rejects.toMatchObject({
      campos: { papel: 'Você não pode desativar nem rebaixar a sua própria conta' },
    })

    // Promove a Ana: agora há dois admins e um pode rebaixar o outro, mas nunca o último.
    await repos.usuarios.atualizar(2, { nome: 'Ana Souza', login: ANA, papel: 'ADMIN' })
    await como(repos, ANA)
    await repos.usuarios.atualizar(1, { nome: 'Bruno Moreira', login: ADMIN, papel: 'VENDEDOR' })
    await expect(repos.usuarios.desativar(2)).rejects.toMatchObject({ campos: { ativo: expect.stringContaining('própria conta') } })
  })

  it('desativar tira o acesso na hora mas preserva os dados; reativar devolve o acesso', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    const vendasDaAna = (await repos.vendas.listar({ usuario: 2 })).length
    expect(vendasDaAna).toBeGreaterThan(0)

    await repos.usuarios.desativar(2)
    expect(await repos.usuarios.listar({ ativo: false })).toMatchObject([{ id: 2, ativo: false }])
    expect(await repos.vendas.listar({ usuario: 2 })).toHaveLength(vendasDaAna)

    await repos.auth.logout()
    await expect(repos.auth.login(ANA, SENHA_EXEMPLO)).rejects.toBeInstanceOf(CredenciaisInvalidasError)

    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    await repos.usuarios.atualizar(2, { nome: 'Ana Souza', login: ANA, papel: 'VENDEDOR', ativo: true })
    await repos.auth.logout()
    await expect(repos.auth.login(ANA, SENHA_EXEMPLO)).resolves.toMatchObject({ id: 2 })
  })

  it('redefinir a senha liga a troca obrigatória e encerra a sessão da pessoa', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    await repos.usuarios.redefinirSenha(2, 'provisoria')
    await expect(repos.usuarios.redefinirSenha(2, '123')).rejects.toBeInstanceOf(ValidacaoError)
    expect((await repos.usuarios.listar({ busca: 'ana' }))[0]).toMatchObject({ deveTrocarSenha: true })

    await repos.auth.logout()
    await expect(repos.auth.login(ANA, SENHA_EXEMPLO)).rejects.toBeInstanceOf(CredenciaisInvalidasError)
    await expect(repos.auth.login(ANA, 'provisoria')).resolves.toMatchObject({ deveTrocarSenha: true })
  })
})

describe('mock: isolamento dos dados entre vendedor e admin', () => {
  it('o vendedor vê só os próprios produtos, vendas e totais', async () => {
    const repos = criar()
    await como(repos, ANA)

    const produtos = await repos.produtos.listar()
    expect(produtos.length).toBeGreaterThan(0)
    expect(produtos.every((p) => p.dono.id === 2 && p.dono.nome === 'Ana Souza')).toBe(true)

    const vendas = await repos.vendas.listar()
    expect(vendas.length).toBeGreaterThan(0)
    expect(vendas.every((v) => v.dono.id === 2)).toBe(true)

    const resumo = await repos.resumo.obter()
    const somaDasVendas = vendas.reduce((s, v) => s + Math.round(v.valorTotal * 100), 0) / 100
    expect(resumo.totalVendido).toBe(somaDasVendas)
    expect(resumo.quantidadeVendas).toBe(vendas.length)
  })

  it('o filtro usuario não faz efeito para o vendedor', async () => {
    const repos = criar()
    await como(repos, ANA)
    const proprias = await repos.vendas.listar()
    expect(await repos.vendas.listar({ usuario: 1 })).toEqual(proprias)
    expect(await repos.resumo.obter({ usuario: 1 })).toEqual(await repos.resumo.obter())
  })

  it('o admin vê tudo e filtra por usuário em vendas e resumo', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    const todas = await repos.vendas.listar()
    const doAdmin = await repos.vendas.listar({ usuario: 1 })
    const daAna = await repos.vendas.listar({ usuario: 2 })

    expect(todas.length).toBe(doAdmin.length + daAna.length)
    expect(new Set(todas.map((v) => v.dono.nome))).toEqual(new Set(['Bruno Moreira', 'Ana Souza']))
    expect(daAna.every((v) => v.dono.id === 2)).toBe(true)

    const resumoTodos = await repos.resumo.obter()
    const resumoAna = await repos.resumo.obter({ usuario: 2 })
    expect(resumoAna.quantidadeVendas).toBe(daAna.length)
    expect(resumoTodos.quantidadeVendas).toBe(todas.length)
    expect((await repos.produtos.listar()).map((p) => p.dono.id)).toContain(2)
  })

  it('vendedor mexendo no registro de outro dono recebe 404; o admin recebe 403 com a mensagem da API', async () => {
    const repos = criar()
    await repos.auth.login(ADMIN, SENHA_EXEMPLO)
    const vendaDaAna = (await repos.vendas.listar({ usuario: 2 }))[0]!
    const produtoDaAna = (await repos.produtos.listar()).find((p) => p.dono.id === 2)!
    const vendaDoAdmin = (await repos.vendas.listar({ usuario: 1 }))[0]!
    const produtoDoAdmin = (await repos.produtos.listar()).find((p) => p.dono.id === 1)!
    const dadosDeVenda = {
      produtoId: vendaDaAna.produtoId,
      dataVenda: vendaDaAna.dataVenda,
      quantidade: 1,
      valorUnitario: 10,
    }
    const dadosDeProduto = {
      nome: 'Outro nome',
      categoria: 'Informática',
      fornecedor: 'Logitech',
      preco: 10,
      percentualComissao: 5,
    }

    // Admin: lê, mas não altera o que é dos outros.
    const mensagem = 'Somente o dono pode alterar este registro.'
    for (const tentativa of [
      () => repos.vendas.atualizar(vendaDaAna.id, dadosDeVenda),
      () => repos.vendas.excluir(vendaDaAna.id),
      () => repos.comissoes.alterarStatus(vendaDaAna.comissao.id, { status: 'RECEBIDA', dataRecebimento: '2026-10-01' }),
      () => repos.produtos.atualizar(produtoDaAna.id, dadosDeProduto),
      () => repos.produtos.desativar(produtoDaAna.id),
    ]) {
      const erro = await tentativa().catch((e: unknown) => e)
      expect(erro).toBeInstanceOf(AcessoNegadoError)
      expect((erro as Error).message).toBe(mensagem)
    }

    // Vendedor: o registro do admin é como se não existisse.
    await como(repos, ANA)
    for (const tentativa of [
      () => repos.vendas.excluir(vendaDoAdmin.id),
      () => repos.comissoes.alterarStatus(vendaDoAdmin.comissao.id, { status: 'RECEBIDA', dataRecebimento: '2026-10-01' }),
      () => repos.produtos.atualizar(produtoDoAdmin.id, dadosDeProduto),
      () => repos.produtos.desativar(produtoDoAdmin.id),
    ]) {
      await expect(tentativa()).rejects.toBeInstanceOf(NaoEncontradoError)
    }
    expect((await repos.vendas.listar()).map((v) => v.id)).not.toContain(vendaDoAdmin.id)
  })

  it('cada um registra venda só com os próprios produtos, e o dono é quem está logado', async () => {
    const repos = criar()
    await como(repos, ANA)
    const produtoDoAdmin = 1
    await expect(
      repos.vendas.registrar({ produtoId: produtoDoAdmin, dataVenda: '2026-10-20', quantidade: 1, valorUnitario: 100 }),
    ).rejects.toMatchObject({ campos: { produtoId: 'Escolha um produto ativo' } })

    const nova = await repos.vendas.registrar({ produtoId: 6, dataVenda: '2026-10-20', quantidade: 1, valorUnitario: 100 })
    expect(nova.dono).toEqual({ id: 2, nome: 'Ana Souza' })

    const criado = await repos.produtos.criar(
      { nome: 'Teclado', categoria: 'Informática', fornecedor: 'Logitech', preco: 200, percentualComissao: 5 },
      FOTO,
    )
    expect(criado.dono).toEqual({ id: 2, nome: 'Ana Souza' })
  })

  it('o nome do produto é único por usuário, não no sistema todo', async () => {
    const repos = criar()
    await como(repos, ANA)
    // A Ana pode ter um produto com o mesmo nome de um produto do admin.
    const dados = { nome: 'Notebook Dell Inspiron', categoria: 'Informática', fornecedor: 'Dell', preco: 2000, percentualComissao: 5 }
    await expect(repos.produtos.criar(dados, FOTO)).resolves.toMatchObject({ nome: dados.nome, dono: { id: 2 } })
    await expect(repos.produtos.criar(dados, FOTO)).rejects.toMatchObject({
      campos: { nome: 'Já existe um produto com esse nome' },
    })
  })
})
