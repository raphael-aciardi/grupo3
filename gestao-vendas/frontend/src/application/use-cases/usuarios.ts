import type {
  EditarUsuarioDados,
  FiltroUsuarios,
  Id,
  NovoUsuarioDados,
  Repositorios,
  Usuario,
} from '@/domain'

/** Lista para o admin; a API ordena por nome e aplica busca, papel e situação. */
export function listarUsuarios(repos: Repositorios, filtro: FiltroUsuarios): Promise<Usuario[]> {
  return repos.usuarios.listar(filtro)
}

/** O usuário nasce com a senha provisória e a troca no primeiro acesso. */
export function criarUsuario(repos: Repositorios, dados: NovoUsuarioDados): Promise<Usuario> {
  return repos.usuarios.criar(dados)
}

/** Edita nome, login e papel, mantendo a situação (ativo/desativado). */
export function editarUsuario(repos: Repositorios, id: Id, dados: EditarUsuarioDados): Promise<Usuario> {
  return repos.usuarios.atualizar(id, dados)
}

export function desativarUsuario(repos: Repositorios, id: Id): Promise<void> {
  return repos.usuarios.desativar(id)
}

/** A API reativa pelo PUT com `ativo: true`; os demais campos seguem como estão. */
export function reativarUsuario(repos: Repositorios, usuario: Usuario): Promise<Usuario> {
  return repos.usuarios.atualizar(usuario.id, {
    nome: usuario.nome,
    login: usuario.login,
    papel: usuario.papel,
    ativo: true,
  })
}

/** Define uma senha provisória: o usuário precisa trocá-la no próximo acesso. */
export function redefinirSenhaDoUsuario(repos: Repositorios, id: Id, novaSenha: string): Promise<void> {
  return repos.usuarios.redefinirSenha(id, novaSenha)
}
