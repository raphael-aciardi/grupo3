import { describe, expect, it, vi } from 'vitest'
import { NaoAutenticadoError, ValidacaoError } from '@/domain'
import { createHttpClient, extrairErrosDeCampo, montarUrl } from './httpClient'

function resposta(status: number, corpo?: unknown) {
  return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('httpClient', () => {
  it('monta a URL sem parâmetros vazios', () => {
    expect(montarUrl('/api/', '/vendas', { de: '2026-10-01', ate: undefined, produto: 3, status: '' })).toBe(
      '/api/vendas?de=2026-10-01&produto=3',
    )
  })

  it('envia cookies da sessão (credentials include) e JSON', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(resposta(200, { ok: true }))
    const http = createHttpClient({ baseUrl: '/api', fetchFn })
    await http.post('/vendas', { json: { quantidade: 1 } })
    const [url, init] = fetchFn.mock.calls[0] ?? []
    expect(url).toBe('/api/vendas')
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: '{"quantidade":1}' })
  })

  it('traduz 401 para NaoAutenticadoError', async () => {
    const http = createHttpClient({ baseUrl: '/api', fetchFn: async () => resposta(401) })
    await expect(http.get('/produtos')).rejects.toBeInstanceOf(NaoAutenticadoError)
  })

  it('traduz 400 para ValidacaoError com os erros por campo', async () => {
    const corpo = { mensagem: 'Dados inválidos', erros: [{ campo: 'preco', mensagem: 'Informe um preço maior que zero' }] }
    const http = createHttpClient({ baseUrl: '/api', fetchFn: async () => resposta(400, corpo) })
    const erro = await http.post('/produtos').catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ValidacaoError)
    expect((erro as ValidacaoError).campos).toEqual({ preco: 'Informe um preço maior que zero' })
    expect((erro as ValidacaoError).message).toBe('Dados inválidos')
  })

  it('entende os formatos de erro mais comuns do Spring', () => {
    expect(extrairErrosDeCampo({ errors: [{ field: 'nome', defaultMessage: 'obrigatório' }] })).toEqual({
      nome: 'obrigatório',
    })
    expect(extrairErrosDeCampo({ fieldErrors: { quantidade: 'deve ser maior que 0' } })).toEqual({
      quantidade: 'deve ser maior que 0',
    })
    expect(extrairErrosDeCampo('texto')).toEqual({})
  })
})
