import {
  CredenciaisInvalidasError,
  NaoAutenticadoError,
  type AlteracaoStatusComissao,
  type AuthRepository,
  type Comissao,
  type ComissaoRepository,
  type DadosProduto,
  type DadosVenda,
  type FiltroUsuarios,
  type FiltroVendas,
  type Periodo,
  type Produto,
  type ProdutoRepository,
  type Repositorios,
  type Resumo,
  type ResumoRepository,
  type Usuario,
  type UsuarioRepository,
  type VendaDetalhada,
  type VendaRepository,
} from '@/domain'
import { criarPreferenciasLocais } from '../storage/preferenciasLocais'
import { createHttpClient, type HttpClient, type HttpClientConfig, type OpcoesRequisicao } from './httpClient'

/** Chave da versão de usuário único, que lembrava o usuário no localStorage. */
const CHAVE_SESSAO_ANTIGA = 'gestao-vendas.usuario'

/** A sessão é só o cookie HttpOnly da API; o estado é restaurado com GET /usuario. */
function esquecerSessaoAntiga(): void {
  try {
    localStorage.removeItem(CHAVE_SESSAO_ANTIGA)
  } catch {
    // armazenamento indisponível: nada a limpar
  }
}

function criarAuthHttp(http: HttpClient): AuthRepository {
  return {
    async login(login, senha) {
      try {
        return await http.post<Usuario>('/login', { json: { login, senha } })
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
        esquecerSessaoAntiga()
      }
    },
    obterSessao: () => http.get<Usuario>('/usuario'),
    async alterarSenha(senhaAtual, novaSenha) {
      await http.put<void>('/usuario/senha', { json: { senhaAtual, novaSenha } })
    },
    atualizarPerfil: (nome) => http.put<Usuario>('/usuario', { json: { nome } }),
    esquecerSessao: esquecerSessaoAntiga,
  }
}

function criarUsuarioHttp(http: HttpClient): UsuarioRepository {
  return {
    listar: (filtro: FiltroUsuarios = {}) =>
      http.get<Usuario[]>('/usuarios', { query: { busca: filtro.busca, papel: filtro.papel, ativo: filtro.ativo } }),
    criar: (dados) => http.post<Usuario>('/usuarios', { json: dados }),
    atualizar: (id, dados) => http.put<Usuario>(`/usuarios/${id}`, { json: dados }),
    desativar: (id) => http.delete<void>(`/usuarios/${id}`),
    redefinirSenha: (id, novaSenha) => http.put<void>(`/usuarios/${id}/senha`, { json: { novaSenha } }),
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
          usuario: filtro.usuario,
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
    obter: (periodo: Periodo = {}) =>
      http.get<Resumo>('/resumo', { query: { de: periodo.de, ate: periodo.ate, usuario: periodo.usuario } }),
  }
}

export function createHttpRepositorios(config: HttpClientConfig): Repositorios {
  const http = createHttpClient(config)
  return {
    auth: criarAuthHttp(http),
    usuarios: criarUsuarioHttp(http),
    produtos: criarProdutoHttp(http),
    vendas: criarVendaHttp(http),
    comissoes: criarComissaoHttp(http),
    resumo: criarResumoHttp(http),
    preferencias: criarPreferenciasLocais(),
  }
}
