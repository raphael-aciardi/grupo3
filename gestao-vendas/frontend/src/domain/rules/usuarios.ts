import type { Dono, Papel, Usuario, FiltroUsuarios } from '../entities/usuario'

/** Mesma regra do back-end: 3 a 40 caracteres minúsculos sem acento, números, ponto, hífen ou sublinhado. */
export const FORMATO_LOGIN = /^[a-z0-9._-]{3,40}$/
export const MENSAGEM_FORMATO_LOGIN = 'Use de 3 a 40 caracteres: letras sem acento, números, ponto, hífen ou sublinhado'

export const ROTULO_PAPEL: Record<Papel, string> = {
  ADMIN: 'Administrador',
  VENDEDOR: 'Vendedor',
}

/** O login é guardado sem espaços nas pontas e em minúsculas. */
export function normalizarLogin(login: string): string {
  return login.trim().toLowerCase()
}

export function ehAdmin(usuario: Pick<Usuario, 'papel'> | null | undefined): boolean {
  return usuario?.papel === 'ADMIN'
}

/**
 * Só o dono altera um produto, uma venda ou a comissão dela; o admin apenas visualiza
 * os registros dos outros (a API responde 403).
 */
export function podeAlterar(usuario: Pick<Usuario, 'id'> | null | undefined, dono: Pick<Dono, 'id'>): boolean {
  return usuario !== null && usuario !== undefined && usuario.id === dono.id
}

/** Mensagens iguais às da API, para o mock responder do mesmo jeito. */
export const MENSAGEM_LOGIN_EM_USO = 'Este login já está em uso'
export const MENSAGEM_ULTIMO_ADMIN = 'É preciso manter pelo menos um administrador ativo'
export const MENSAGEM_AUTOPROTECAO = 'Você não pode desativar nem rebaixar a sua própria conta'
export const MENSAGEM_SOMENTE_ADMIN = 'Acesso restrito ao administrador.'
export const MENSAGEM_SOMENTE_DONO = 'Somente o dono pode alterar este registro.'

interface EstadoDeAcesso {
  papel: Papel
  ativo: boolean
}

/**
 * Confere a mudança de papel/ativo de um usuário (SDD-Usuarios, regras 3 e 4):
 * o admin não desativa nem rebaixa a si mesmo e sempre sobra um administrador ativo.
 * Devolve o erro por campo (`papel` ou `ativo`) ou null quando a mudança é permitida.
 */
export function conferirMudancaDeAcesso(params: {
  ehOProprio: boolean
  antes: EstadoDeAcesso
  depois: EstadoDeAcesso
  adminsAtivos: number
}): Record<string, string> | null {
  const { ehOProprio, antes, depois, adminsAtivos } = params
  const eraAdminAtivo = antes.papel === 'ADMIN' && antes.ativo
  const continuaAdminAtivo = depois.papel === 'ADMIN' && depois.ativo
  if (!eraAdminAtivo || continuaAdminAtivo) return null
  const campo = depois.ativo ? 'papel' : 'ativo'
  if (ehOProprio) return { [campo]: MENSAGEM_AUTOPROTECAO }
  if (adminsAtivos <= 1) return { [campo]: MENSAGEM_ULTIMO_ADMIN }
  return null
}

/** Filtros de usuários aplicados em memória (mock); a API faz o mesmo no servidor. */
export function filtrarUsuarios(usuarios: readonly Usuario[], filtro: FiltroUsuarios = {}): Usuario[] {
  const termo = filtro.busca?.trim().toLowerCase() ?? ''
  return usuarios
    .filter((u) => {
      if (termo && !u.nome.toLowerCase().includes(termo) && !u.login.includes(termo)) return false
      if (filtro.papel && u.papel !== filtro.papel) return false
      if (filtro.ativo !== undefined && u.ativo !== filtro.ativo) return false
      return true
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
