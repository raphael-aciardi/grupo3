import type {
  AlteracaoStatusComissao,
  Comissao,
  DadosProduto,
  DadosVenda,
  FiltroVendas,
  Id,
  Periodo,
  Preferencias,
  Produto,
  Resumo,
  Usuario,
  VendaDetalhada,
} from '../entities'

/**
 * Portas (interfaces) que a camada application usa. A infrastructure fornece
 * uma implementação HTTP (API NestJS) e outra em memória (mock).
 * Todas rejeitam com os erros de domain/errors.ts, nunca com status HTTP.
 */
export interface AuthRepository {
  /** Acesso só com senha (usuário único). */
  login(senha: string): Promise<Usuario>
  logout(): Promise<void>
  alterarSenha(senhaAtual: string, novaSenha: string): Promise<void>
  /** Atualiza o nome exibido do usuário. */
  atualizarPerfil(nome: string): Promise<Usuario>
  /** Usuário da sessão lembrado localmente (a API não tem um GET de sessão). */
  usuarioDaSessao(): Usuario | null
  /** Esquece o usuário lembrado (após 401). */
  esquecerSessao(): void
}

export interface ProdutoRepository {
  listar(): Promise<Produto[]>
  criar(dados: DadosProduto, foto: File): Promise<Produto>
  atualizar(id: Id, dados: DadosProduto, foto?: File): Promise<Produto>
  /** DELETE /produtos/{id}: desativa (não apaga). */
  desativar(id: Id): Promise<void>
}

export interface VendaRepository {
  listar(filtro?: FiltroVendas): Promise<VendaDetalhada[]>
  /** A foto é opcional; com foto o envio é multipart. */
  registrar(dados: DadosVenda, foto?: File): Promise<VendaDetalhada>
  atualizar(id: Id, dados: DadosVenda, foto?: File): Promise<VendaDetalhada>
  excluir(id: Id): Promise<void>
}

export interface ComissaoRepository {
  alterarStatus(id: Id, alteracao: AlteracaoStatusComissao): Promise<Comissao>
}

export interface ResumoRepository {
  obter(periodo?: Periodo): Promise<Resumo>
}

/** Preferências locais (este navegador). Síncrono: não depende da API. */
export interface PreferenciasRepository {
  carregar(): Preferencias
  salvar(preferencias: Preferencias): void
}

export interface Repositorios {
  auth: AuthRepository
  produtos: ProdutoRepository
  vendas: VendaRepository
  comissoes: ComissaoRepository
  resumo: ResumoRepository
  preferencias: PreferenciasRepository
}
