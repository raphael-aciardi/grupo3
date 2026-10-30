import {
  AcessoNegadoError,
  ErroInesperado,
  NaoAutenticadoError,
  NaoEncontradoError,
  TrocaDeSenhaObrigatoriaError,
  ValidacaoError,
} from '@/domain'

export type Query = Record<string, string | number | boolean | undefined>

export interface OpcoesRequisicao {
  /** Corpo JSON. */
  json?: unknown
  /** Corpo multipart (o navegador define o boundary). */
  formData?: FormData
  query?: Query
}

export interface HttpClient {
  get<T>(caminho: string, opcoes?: OpcoesRequisicao): Promise<T>
  post<T>(caminho: string, opcoes?: OpcoesRequisicao): Promise<T>
  put<T>(caminho: string, opcoes?: OpcoesRequisicao): Promise<T>
  patch<T>(caminho: string, opcoes?: OpcoesRequisicao): Promise<T>
  delete<T>(caminho: string, opcoes?: OpcoesRequisicao): Promise<T>
}

export interface HttpClientConfig {
  /** Ex.: "/api" (mesmo domínio, via proxy do Vite) ou "https://api.exemplo.com/api". */
  baseUrl: string
  fetchFn?: typeof fetch
}

const METODOS_QUE_ALTERAM = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** `codigo` do 403 da API quando a senha é provisória. */
export const CODIGO_TROCA_DE_SENHA = 'TROCA_DE_SENHA_OBRIGATORIA'

export function montarUrl(baseUrl: string, caminho: string, query?: Query): string {
  const base = baseUrl.replace(/\/+$/, '')
  const rota = caminho.startsWith('/') ? caminho : `/${caminho}`
  const params = new URLSearchParams()
  for (const [chave, valor] of Object.entries(query ?? {})) {
    if (valor !== undefined && valor !== '') params.set(chave, String(valor))
  }
  const qs = params.toString()
  return `${base}${rota}${qs ? `?${qs}` : ''}`
}

/** Se o back-end gravar o cookie XSRF-TOKEN (proteção CSRF), devolvemos no cabeçalho. */
function lerTokenCsrf(): string | undefined {
  if (typeof document === 'undefined') return undefined
  const par = document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='))
  return par ? decodeURIComponent(par.slice('XSRF-TOKEN='.length)) : undefined
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : undefined
}

/**
 * Extrai erros por campo de formatos comuns de API (NestJS/class-validator e outros):
 *  - { erros | campos | fieldErrors | errors: { campo: "mensagem" } }
 *  - { erros | errors | fieldErrors: [{ campo | field, mensagem | message | defaultMessage }] }
 */
export function extrairErrosDeCampo(corpo: unknown): Record<string, string> {
  const resultado: Record<string, string> = {}
  if (!ehObjeto(corpo)) return resultado
  for (const chave of ['erros', 'campos', 'fieldErrors', 'errors']) {
    const valor = corpo[chave]
    if (ehObjeto(valor)) {
      for (const [campo, msg] of Object.entries(valor)) {
        const m = texto(msg) ?? (Array.isArray(msg) ? texto(msg[0]) : undefined)
        if (m) resultado[campo] = m
      }
    } else if (Array.isArray(valor)) {
      for (const item of valor) {
        if (!ehObjeto(item)) continue
        const campo = texto(item.campo) ?? texto(item.field)
        const msg = texto(item.mensagem) ?? texto(item.message) ?? texto(item.defaultMessage)
        if (campo && msg) resultado[campo] = msg
      }
    }
  }
  return resultado
}

function mensagemGeral(corpo: unknown): string | undefined {
  if (!ehObjeto(corpo)) return undefined
  return texto(corpo.mensagem) ?? texto(corpo.message) ?? texto(corpo.detail) ?? texto(corpo.title)
}

async function lerCorpo(resposta: Response): Promise<unknown> {
  if (resposta.status === 204) return undefined
  const conteudo = await resposta.text()
  if (!conteudo) return undefined
  try {
    return JSON.parse(conteudo) as unknown
  } catch {
    return conteudo
  }
}

export function createHttpClient({ baseUrl, fetchFn }: HttpClientConfig): HttpClient {
  const executarFetch: typeof fetch = fetchFn ?? ((...args) => globalThis.fetch(...args))

  async function requisitar<T>(metodo: string, caminho: string, opcoes: OpcoesRequisicao = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    let body: BodyInit | undefined
    if (opcoes.json !== undefined) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(opcoes.json)
    } else if (opcoes.formData) {
      body = opcoes.formData
    }
    if (METODOS_QUE_ALTERAM.has(metodo)) {
      const csrf = lerTokenCsrf()
      if (csrf) headers['X-XSRF-TOKEN'] = csrf
    }

    let resposta: Response
    try {
      resposta = await executarFetch(montarUrl(baseUrl, caminho, opcoes.query), {
        method: metodo,
        headers,
        body,
        credentials: 'include',
      })
    } catch {
      throw new ErroInesperado('Sem conexão com o servidor. Verifique sua internet e tente novamente.')
    }

    const corpo = await lerCorpo(resposta)

    if (resposta.ok) return corpo as T
    if (resposta.status === 401) throw new NaoAutenticadoError()
    if (resposta.status === 400 || resposta.status === 422) {
      throw new ValidacaoError(extrairErrosDeCampo(corpo), mensagemGeral(corpo))
    }
    if (resposta.status === 403) {
      // Senha provisória: o guard da API bloqueia tudo até a troca.
      if (ehObjeto(corpo) && corpo.codigo === CODIGO_TROCA_DE_SENHA) {
        throw new TrocaDeSenhaObrigatoriaError(mensagemGeral(corpo))
      }
      throw new AcessoNegadoError(mensagemGeral(corpo))
    }
    if (resposta.status === 404) throw new NaoEncontradoError(mensagemGeral(corpo))
    throw new ErroInesperado(resposta.status >= 500 ? undefined : mensagemGeral(corpo))
  }

  return {
    get: (c, o) => requisitar('GET', c, o),
    post: (c, o) => requisitar('POST', c, o),
    put: (c, o) => requisitar('PUT', c, o),
    patch: (c, o) => requisitar('PATCH', c, o),
    delete: (c, o) => requisitar('DELETE', c, o),
  }
}
