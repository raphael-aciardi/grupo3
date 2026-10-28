/**
 * Regras puras do bloqueio de login: depois de 5 senhas erradas seguidas,
 * o acesso fica bloqueado por 5 minutos. A contagem fica no banco (tabela usuario).
 */
export const MAX_TENTATIVAS_LOGIN = 5;
export const DURACAO_BLOQUEIO_MS = 5 * 60 * 1000;

export function estaBloqueado(bloqueadoAte: Date | null, agora: Date): boolean {
  return bloqueadoAte !== null && bloqueadoAte.getTime() > agora.getTime();
}

/** Minutos (arredondados para cima) até o fim do bloqueio. */
export function minutosRestantes(bloqueadoAte: Date, agora: Date): number {
  return Math.max(1, Math.ceil((bloqueadoAte.getTime() - agora.getTime()) / 60_000));
}

export function mensagemBloqueio(minutos: number): string {
  const unidade = minutos === 1 ? 'minuto' : 'minutos';
  return `Muitas tentativas com senha errada. Tente novamente em ${minutos} ${unidade}.`;
}

/** Com o total de falhas já somado, diz se o bloqueio deve começar agora. */
export function deveBloquear(tentativasFalhas: number): boolean {
  return tentativasFalhas >= MAX_TENTATIVAS_LOGIN;
}

export function fimDoBloqueio(agora: Date): Date {
  return new Date(agora.getTime() + DURACAO_BLOQUEIO_MS);
}
