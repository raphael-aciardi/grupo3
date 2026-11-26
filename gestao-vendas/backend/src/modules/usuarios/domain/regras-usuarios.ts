/**
 * Regras puras dos usuários (SDD-Usuarios, seção 6.5). Sem Nest nem Prisma,
 * para serem testadas sozinhas e usadas também pelos seeds.
 */
import { ErroValidacao } from '../../../common/erros/erro-validacao';

export const PAPEIS = ['ADMIN', 'VENDEDOR'] as const;
export type PapelUsuario = (typeof PAPEIS)[number];

/** 3 a 40 caracteres: letras minúsculas sem acento, números, ponto, hífen e sublinhado. */
export const FORMATO_LOGIN = /^[a-z0-9._-]{3,40}$/;
export const MENSAGEM_FORMATO_LOGIN =
  'Use de 3 a 40 caracteres: letras sem acento, números, ponto, hífen ou sublinhado';
export const MENSAGEM_LOGIN_EM_USO = 'Este login já está em uso';
export const MENSAGEM_ULTIMO_ADMIN = 'É preciso manter pelo menos um administrador ativo';
export const MENSAGEM_AUTOPROTECAO = 'Você não pode desativar nem rebaixar a sua própria conta';

/** O login é guardado sem espaços nas pontas e em minúsculas. */
export function normalizarLogin(login: string): string {
  return login.trim().toLowerCase();
}

export function loginValido(login: string): boolean {
  return FORMATO_LOGIN.test(login);
}

/**
 * Mesmas regras dos DTOs da API (nome 2-80, login no formato, senha 6-72), para
 * scripts de linha de comando que gravam usuários sem passar pelo ValidationPipe.
 * Devolve os erros por campo (vazio = válido). O login já deve vir normalizado.
 */
export function validarNovoUsuario(dados: {
  nome: string;
  login: string;
  senha: string;
}): Record<string, string> {
  const erros: Record<string, string> = {};
  const nome = dados.nome.trim();
  if (nome.length < 2) erros.nome = 'Informe o nome (pelo menos 2 letras)';
  else if (nome.length > 80) erros.nome = 'Use no máximo 80 caracteres';
  if (!loginValido(dados.login)) erros.login = MENSAGEM_FORMATO_LOGIN;
  if (dados.senha.length < 6) erros.senha = 'A senha deve ter pelo menos 6 caracteres';
  // O bcrypt considera só os primeiros 72 bytes.
  else if (dados.senha.length > 72) erros.senha = 'Use no máximo 72 caracteres';
  return erros;
}

export interface EstadoAdmin {
  papel: PapelUsuario;
  ativo: boolean;
}

/** O usuário conta como administrador ativo (o que precisa sobrar pelo menos um). */
export function ehAdminAtivo(usuario: EstadoAdmin): boolean {
  return usuario.papel === 'ADMIN' && usuario.ativo;
}

/**
 * Confere a mudança de papel/ativo de um usuário.
 * - o admin não desativa nem rebaixa a si mesmo;
 * - não pode sobrar nenhum admin ativo (`adminsAtivos` conta o próprio, se for um).
 */
export function conferirMudancaDeAcesso(params: {
  ehOProprio: boolean;
  antes: EstadoAdmin;
  depois: EstadoAdmin;
  adminsAtivos: number;
}): void {
  const { ehOProprio, antes, depois, adminsAtivos } = params;
  const perdeAdmin = ehAdminAtivo(antes) && !ehAdminAtivo(depois);
  if (!perdeAdmin) return;

  const campo = depois.ativo ? 'papel' : 'ativo';
  if (ehOProprio) throw new ErroValidacao({ [campo]: MENSAGEM_AUTOPROTECAO });
  if (adminsAtivos <= 1) throw new ErroValidacao({ [campo]: MENSAGEM_ULTIMO_ADMIN });
}
