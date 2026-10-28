import {
  CredenciaisInvalidasError,
  NaoAutenticadoError,
  type AlteracaoStatusComissao,
  type AuthRepository,
  type Comissao,
  type ComissaoRepository,
  type DadosProduto,
  type DadosVenda,
  type FiltroVendas,
  type Periodo,
  type Produto,
  type ProdutoRepository,
  type Repositorios,
  type Resumo,
  type ResumoRepository,
  type Usuario,
  type VendaDetalhada,
  type VendaRepository,
} from '@/domain'
import { criarPreferenciasLocais } from '../storage/preferenciasLocais'
import { sessaoLocal } from '../storage/sessaoLocal'
import { createHttpClient, type HttpClient, type HttpClientConfig, type OpcoesRequisicao } from './httpClient'

function criarAuthHttp(http: HttpClient): AuthRepository {
  return {
    async login(senha) {
      try {
        const usuario = await http.post<Usuario>('/login', { json: { senha } })
        sessaoLocal.salvar(usuario)
        return usuario
      } catch (erro) {
        if (erro instanceof NaoAutenticadoError) throw new CredenciaisInvalidasError()
        throw erro
      }
    },
    async logout() {
      try {
        await http.post<void>('/logout')
      } catch (erro) {
        if (!(erro instanceof NaoAutenticadoError)) throw erro
      } finally {
        sessaoLocal.limpar()
      }
    },
    async alterarSenha(senhaAtual, novaSenha) {
      await http.put<void>('/usuario/senha', { json: { senhaAtual, novaSenha } })
    },
    async atualizarPerfil(nome) {
      const usuario = await http.put<Usuario>('/usuario', { json: { nome } })
      sessaoLocal.salvar(usuario)
      return usuario
    },
    usuarioDaSessao: () => sessaoLocal.carregar(),
    esquecerSessao: () => sessaoLocal.limpar(),
  }
}

/** Multipart com uma parte JSON e a parte "foto" (arquivo), lida no NestJS com FileInterceptor. */
function multipart(parte: string, dados: unknown, foto?: File): FormData {
  const fd = new FormData()
  fd.append(parte, new Blob([JSON.stringify(dados)], { type: 'application/json' }))
  if (foto) fd.append('foto', foto)
  return fd
}

function criarProdutoHttp(http: HttpClient): ProdutoRepository {
  return {
    listar: () => http.get<Produto[]>('/produtos'),
    criar: (dados: DadosProduto, foto) => http.post<Produto>('/produtos', { formData: multipart('produto', dados, foto) }),
    atualizar: (id, dados, foto) =>
      http.put<Produto>(`/produtos/${id}`, { formData: multipart('produto', dados, foto) }),
    desativar: (id) => http.delete<void>(`/produtos/${id}`),
  }
}

/** Venda sem foto vai em JSON; com foto, multipart com as partes "venda" e "foto". */
function corpoVenda(dados: DadosVenda, foto?: File): OpcoesRequisicao {
  return foto ? { formData: multipart('venda', dados, foto) } : { json: dados }
}

function criarVendaHttp(http: HttpClient): VendaRepository {
  return {
    listar: (filtro: FiltroVendas = {}) =>
      http.get<VendaDetalhada[]>('/vendas', {
        query: {
          de: filtro.de,
          ate: filtro.ate,
          produto: filtro.produto,
          fornecedor: filtro.fornecedor,
          status: filtro.status,
        },
      }),
    registrar: (dados, foto) => http.post<VendaDetalhada>('/vendas', corpoVenda(dados, foto)),
    atualizar: (id, dados, foto) => http.put<VendaDetalhada>(`/vendas/${id}`, corpoVenda(dados, foto)),
    excluir: (id) => http.delete<void>(`/vendas/${id}`),
  }
}

function criarComissaoHttp(http: HttpClient): ComissaoRepository {
  return {
    alterarStatus: (id, alteracao: AlteracaoStatusComissao) =>
      http.patch<Comissao>(`/comissoes/${id}`, { json: alteracao }),
  }
}

function criarResumoHttp(http: HttpClient): ResumoRepository {
  return {
    obter: (periodo: Periodo = {}) => http.get<Resumo>('/resumo', { query: { de: periodo.de, ate: periodo.ate } }),
  }
}

export function createHttpRepositorios(config: HttpClientConfig): Repositorios {
  const http = createHttpClient(config)
  return {
    auth: criarAuthHttp(http),
    produtos: criarProdutoHttp(http),
    vendas: criarVendaHttp(http),
    comissoes: criarComissaoHttp(http),
    resumo: criarResumoHttp(http),
    preferencias: criarPreferenciasLocais(),
  }
}
