import { afterEach, describe, expect, it, vi } from 'vitest'
import { CredenciaisInvalidasError } from '@/domain'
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

afterEach(() => localStorage.clear())

describe('repositórios HTTP', () => {
  it('login envia só a senha em POST /api/login e lembra o usuário', async () => {
    const { repos, fetchFn } = criar(resposta(200, { id: 1, nome: 'Bruno' }))
    await expect(repos.auth.login('segredo')).resolves.toEqual({ id: 1, nome: 'Bruno' })
    const [url, init] = fetchFn.mock.calls[0] ?? []
    expect(url).toBe('/api/login')
    expect(init).toMatchObject({ method: 'POST', body: '{"senha":"segredo"}' })
    expect(repos.auth.usuarioDaSessao()).toEqual({ id: 1, nome: 'Bruno' })
  })

  it('401 no login vira "Senha incorreta."', async () => {
    const { repos } = criar(resposta(401))
    await expect(repos.auth.login('errada')).rejects.toBeInstanceOf(CredenciaisInvalidasError)
    await expect(repos.auth.login('errada')).rejects.toThrow('Senha incorreta.')
  })

  it('perfil: PUT /api/usuario com o nome', async () => {
    const { repos, fetchFn } = criar(resposta(200, { id: 1, nome: 'Bruno Esteves' }))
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
