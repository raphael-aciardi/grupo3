import type {
  AlteracaoStatusComissao,
  Comissao,
  DadosProduto,
  DadosUsuario,
  DadosVenda,
  FiltroUsuarios,
  FiltroVendas,
  Id,
  NovoUsuario,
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
  /** Acesso com login e senha; login ou senha errados rejeitam com CredenciaisInvalidasError. */
  login(login: string, senha: string): Promise<Usuario>
  logout(): Promise<void>
  /** GET /usuario: usuário da sessão atual (restaura o estado ao abrir o app); sem sessão, NaoAutenticadoError. */
  obterSessao(): Promise<Usuario>
  /** Também libera a senha provisória (deveTrocarSenha passa a false). */
  alterarSenha(senhaAtual: string, novaSenha: string): Promise<void>
  /** Atualiza o nome exibido do usuário. */
  atualizarPerfil(nome: string): Promise<Usuario>
  /** Esquece o que estiver guardado da sessão neste navegador (após 401). */
  esquecerSessao(): void
}

/** Gestão de usuários: só o admin (para o vendedor, a API responde 403). */
export interface UsuarioRepository {
  listar(filtro?: FiltroUsuarios): Promise<Usuario[]>
  /** Cria com senha provisória (o usuário troca no primeiro acesso). */
  criar(dados: NovoUsuario): Promise<Usuario>
  /** `ativo` false desativa e true reativa; sem ele, mantém. */
  atualizar(id: Id, dados: DadosUsuario & { ativo?: boolean }): Promise<Usuario>
  /** DELETE /usuarios/{id}: desativa (não apaga) e encerra as sessões dele. */
  desativar(id: Id): Promise<void>
  /** Define uma senha provisória e encerra as sessões do usuário. */
  redefinirSenha(id: Id, novaSenha: string): Promise<void>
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
  usuarios: UsuarioRepository
  produtos: ProdutoRepository
  vendas: VendaRepository
  comissoes: ComissaoRepository
  resumo: ResumoRepository
  preferencias: PreferenciasRepository
}
