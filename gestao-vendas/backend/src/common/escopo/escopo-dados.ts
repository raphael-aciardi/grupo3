/**
 * Quem vê e quem altera o quê (SDD-Usuarios, seções 4 e 6.3).
 * - VENDEDOR: só os próprios registros; os de outros "não existem" (404).
 * - ADMIN: vê os de todos (com filtro opcional por usuário), mas só altera os próprios (403).
 * O dono vem sempre da sessão, nunca do corpo da requisição.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { SessaoAtual } from '../decorators/usuario-atual.decorator';

export type EscopoSessao = Pick<SessaoAtual, 'usuarioId' | 'papel'>;

export const MENSAGEM_SOMENTE_DONO = 'Somente o dono pode alterar este registro.';

/** Pedaço do `where` do Prisma que limita a consulta aos registros visíveis. */
export function filtroDoDono(sessao: EscopoSessao, usuarioFiltro?: number): { usuarioId?: number } {
  if (sessao.papel !== 'ADMIN') return { usuarioId: sessao.usuarioId };
  return usuarioFiltro !== undefined ? { usuarioId: usuarioFiltro } : {};
}

export function podeVer(sessao: EscopoSessao, donoId: number): boolean {
  return sessao.papel === 'ADMIN' || sessao.usuarioId === donoId;
}

/**
 * Leitura de um registro: 404 (com a mensagem do recurso) se estiver fora do escopo,
 * igual a quando o registro não existe.
 */
export function garantirVisivel(
  sessao: EscopoSessao,
  donoId: number,
  mensagemNaoEncontrado: string,
): void {
  if (!podeVer(sessao, donoId)) throw new NotFoundException({ mensagem: mensagemNaoEncontrado });
}

/** Alteração exige ser o dono: 404 para o vendedor de fora, 403 para o admin. */
export function garantirDono(
  sessao: EscopoSessao,
  donoId: number,
  mensagemNaoEncontrado: string,
): void {
  if (sessao.usuarioId === donoId) return;
  garantirVisivel(sessao, donoId, mensagemNaoEncontrado);
  throw new ForbiddenException({ mensagem: MENSAGEM_SOMENTE_DONO });
}
