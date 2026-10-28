import { createHash, randomBytes } from 'node:crypto';

/** Sessão expira após 30 minutos sem uso (renovação deslizante). */
export const DURACAO_SESSAO_MS = 30 * 60 * 1000;
/** Evita gravar no banco a cada requisição: renova no máximo uma vez por minuto. */
export const INTERVALO_MINIMO_RENOVACAO_MS = 60 * 1000;

export const NOME_COOKIE_SESSAO = 'sessao';

/** Token aleatório de 256 bits que vai no cookie. */
export function gerarTokenSessao(): string {
  return randomBytes(32).toString('base64url');
}

/** Só o hash do token é gravado no banco. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function expiracaoAPartirDe(agora: Date): Date {
  return new Date(agora.getTime() + DURACAO_SESSAO_MS);
}

/** Renova se já passou o intervalo mínimo desde a última renovação. */
export function deveRenovar(expiraEm: Date, agora: Date): boolean {
  const tempoDesdeRenovacao = DURACAO_SESSAO_MS - (expiraEm.getTime() - agora.getTime());
  return tempoDesdeRenovacao >= INTERVALO_MINIMO_RENOVACAO_MS;
}
