import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AcessoNegadoError,
  CredenciaisInvalidasError,
  NaoAutenticadoError,
  TrocaDeSenhaObrigatoriaError,
  ValidacaoError,
} from '@/domain'
import { createHttpRepositorios } from './httpRepositorios'

function resposta(status: number, corpo?: unknown) {
  return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function criar(respostaFixa: Response) {
  const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(respostaFixa)
  return { repos: createHttpRepositorios({ baseUrl: '/api', fetchFn }), fetchFn }
}

const USUARIO_API = {
  id: 1,
  nome: 'Bruno',
  login: 'bruno',
  papel: 'ADMIN',
  ativo: true,
  deveTrocarSenha: false,
  criadoEm: '2026-10-27T12:00:00.000Z',
}

afterEach(() => localStorage.clear())

describe('repositórios HTTP', () => {
  it('login envia login e senha em POST /api/login e não guarda nada no navegador', async () => {
    const { repos, fetchFn } = criar(resposta(200, USUARIO_API))
    await expect(repos.auth.login('bruno', 'segredo')).resolves.toEqual(USUARIO_API)
    const [url, init] = fetchFn.mock.calls[0] ?? []
    expect(url).toBe('/api/login')
    expect(init).toMatchObject({ method: 'POST', body: '{"login":"bruno","senha":"segredo"}', credentials: 'include' })
    expect(localStorage.length).toBe(0)
  })

  it('401 no login vira "Login ou senha incorretos."', async () => {
    const { repos } = criar(resposta(401))
    await expect(repos.auth.login('bruno', 'errada')).rejects.toBeInstanceOf(CredenciaisInvalidasError)
    await expect(repos.auth.login('bruno', 'errada')).rejects.toThrow('Login ou senha incorretos.')
  })

  it('429 no login mostra a mensagem de bloqueio da API', async () => {
    const mensagem = 'Muitas tentativas com senha errada. Tente novamente em 3 minutos.'
    const { repos } = criar(resposta(429, { mensagem }))
    await expect(repos.auth.login('bruno', 'x')).rejects.toThrow(mensagem)
  })

  it('restaura a sessão com GET /api/usuario; sem cookie válido (401) rejeita com NaoAutenticadoError', async () => {
    const { repos, fetchFn } = criar(resposta(200, USUARIO_API))
    await expect(repos.auth.obterSessao()).resolves.toEqual(USUARIO_API)
    expect(fetchFn.mock.calls[0]?.[0]).toBe('/api/usuario')
    expect(fetchFn.mock.calls[0]?.[1]).toMatchObject({ method: 'GET' })

    fetchFn.mockResolvedValueOnce(resposta(401, { mensagem: 'Sua sessão expirou. Entre novamente.' }))
    await expect(repos.auth.obterSessao()).rejects.toBeInstanceOf(NaoAutenticadoError)
  })

  it('403 TROCA_DE_SENHA_OBRIGATORIA vira TrocaDeSenhaObrigatoriaError; outro 403 vira AcessoNegadoError', async () => {
    const { repos, fetchFn } = criar(
      resposta(403, { codigo: 'TROCA_DE_SENHA_OBRIGATORIA', mensagem: 'Troque sua senha para continuar.' }),
    )
    await expect(repos.vendas.listar()).rejects.toBeInstanceOf(TrocaDeSenhaObrigatoriaError)

    fetchFn.mockResolvedValueOnce(resposta(403, { mensagem: 'Somente o dono pode alterar este registro.' }))
    const erro = await repos.vendas.excluir(1).catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(AcessoNegadoError)
    expect(erro).not.toBeInstanceOf(TrocaDeSenhaObrigatoriaError)
    expect((erro as Error).message).toBe('Somente o dono pode alterar este registro.')
  })

  it('troca de senha: PUT /api/usuario/senha com senhaAtual e novaSenha', async () => {
    const { repos, fetchFn } = criar(resposta(204))
    await repos.auth.alterarSenha('provisoria', 'nova-senha')
    expect(fetchFn.mock.calls[0]?.[0]).toBe('/api/usuario/senha')
    expect(fetchFn.mock.calls[0]?.[1]).toMatchObject({
      method: 'PUT',
      body: '{"senhaAtual":"provisoria","novaSenha":"nova-senha"}',
    })
  })

  it('usuários (admin): lista com filtros, cria, edita, desativa e redefine a senha', async () => {
    const { repos, fetchFn } = criar(resposta(200, [USUARIO_API]))
    await repos.usuarios.listar({ busca: 'ana', papel: 'VENDEDOR', ativo: false })
    expect(fetchFn.mock.calls[0]?.[0]).toBe('/api/usuarios?busca=ana&papel=VENDEDOR&ativo=false')

    fetchFn.mockResolvedValueOnce(resposta(201, USUARIO_API))
    await repos.usuarios.criar({ nome: 'Ana Souza', login: 'ana', papel: 'VENDEDOR', senha: 'provisoria' })
    expect(fetchFn.mock.calls[1]?.[0]).toBe('/api/usuarios')
    expect(fetchFn.mock.calls[1]?.[1]).toMatchObject({
      method: 'POST',
      body: '{"nome":"Ana Souza","login":"ana","papel":"VENDEDOR","senha":"provisoria"}',
    })

    fetchFn.mockResolvedValueOnce(resposta(200, USUARIO_API))
    await repos.usuarios.atualizar(2, { nome: 'Ana S.', login: 'ana', papel: 'VENDEDOR', ativo: true })
    expect(fetchFn.mock.calls[2]?.[0]).toBe('/api/usuarios/2')
    expect(fetchFn.mock.calls[2]?.[1]).toMatchObject({ method: 'PUT' })

    fetchFn.mockResolvedValueOnce(resposta(204))
    await repos.usuarios.desativar(2)
    expect(fetchFn.mock.calls[3]?.[0]).toBe('/api/usuarios/2')
    expect(fetchFn.mock.calls[3]?.[1]).toMatchObject({ method: 'DELETE' })

    fetchFn.mockResolvedValueOnce(resposta(204))
    await repos.usuarios.redefinirSenha(2, 'outra-senha')
    expect(fetchFn.mock.calls[4]?.[0]).toBe('/api/usuarios/2/senha')
    expect(fetchFn.mock.calls[4]?.[1]).toMatchObject({ method: 'PUT', body: '{"novaSenha":"outra-senha"}' })
  })

  it('erro de campo da API ao criar usuário (login em uso) chega como ValidacaoError no campo', async () => {
    const { repos } = criar(
      resposta(400, { mensagem: 'Dados inválidos', erros: [{ campo: 'login', mensagem: 'Este login já está em uso' }] }),
    )
    const erro = await repos.usuarios
      .criar({ nome: 'Ana', login: 'ana', papel: 'VENDEDOR', senha: '123456' })
      .catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ValidacaoError)
    expect((erro as ValidacaoError).campos).toEqual({ login: 'Este login já está em uso' })
  })

  it('vendas, produtos e resumo aceitam o filtro de vendedor (?usuario=)', async () => {
    const { repos, fetchFn } = criar(resposta(200, []))
    await repos.vendas.listar({ usuario: 2 })
    expect(fetchFn.mock.calls[0]?.[0]).toBe('/api/vendas?usuario=2')
    fetchFn.mockResolvedValueOnce(resposta(200, {}))
    await repos.resumo.obter({ de: '2026-10-01', usuario: 2 })
    expect(fetchFn.mock.calls[1]?.[0]).toBe('/api/resumo?de=2026-10-01&usuario=2')
  })

  it('perfil: PUT /api/usuario com o nome', async () => {
    const { repos, fetchFn } = criar(resposta(200, { ...USUARIO_API, nome: 'Bruno Esteves' }))
    await repos.auth.atualizarPerfil('Bruno Esteves')
    expect(fetchFn.mock.calls[0]?.[0]).toBe('/api/usuario')
    expect(fetchFn.mock.calls[0]?.[1]).toMatchObject({ method: 'PUT', body: '{"nome":"Bruno Esteves"}' })
  })

  it('lista vendas com o filtro de fornecedor', async () => {
    const { repos, fetchFn } = criar(resposta(200, []))
    await repos.vendas.listar({ fornecedor: 'Dell', status: 'PENDENTE' })
    expect(fetchFn.mock.calls[0]?.[0]).toBe('/api/vendas?fornecedor=Dell&status=PENDENTE')
  })

  it('registra venda em JSON com statusComissao, ou multipart quando há foto', async () => {
    const dados = { produtoId: 1, dataVenda: '2025-04-10', quantidade: 1, valorUnitario: 2500, statusComissao: 'RECEBIDA' as const }
    const { repos, fetchFn } = criar(resposta(201, {}))
    await repos.vendas.registrar(dados)
    expect(fetchFn.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', body: JSON.stringify(dados) })

    fetchFn.mockResolvedValueOnce(resposta(201, {}))
    await repos.vendas.registrar(dados, new File(['x'], 'v.png', { type: 'image/png' }))
    const corpo = fetchFn.mock.calls[1]?.[1]?.body
    expect(corpo).toBeInstanceOf(FormData)
    expect((corpo as FormData).get('foto')).toBeInstanceOf(File)
    expect((corpo as FormData).get('venda')).toBeInstanceOf(Blob)
  })
})
