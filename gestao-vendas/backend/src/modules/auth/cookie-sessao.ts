import type { CookieOptions, Response } from 'express';
import { DURACAO_SESSAO_MS, NOME_COOKIE_SESSAO } from './domain/sessao';

/** Cookie HttpOnly + SameSite=Lax; Secure em produção (HTTPS). */
export function opcoesCookieSessao(producao: boolean): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: producao,
    path: '/',
    maxAge: DURACAO_SESSAO_MS,
  };
}

export function gravarCookieSessao(res: Response, token: string, producao: boolean): void {
  res.cookie(NOME_COOKIE_SESSAO, token, opcoesCookieSessao(producao));
}

export function apagarCookieSessao(res: Response, producao: boolean): void {
  const { maxAge: _ignorado, ...opcoes } = opcoesCookieSessao(producao);
  res.clearCookie(NOME_COOKIE_SESSAO, opcoes);
}

export function lerCookieSessao(cookies: unknown): string | undefined {
  if (typeof cookies !== 'object' || cookies === null) return undefined;
  const valor = (cookies as Record<string, unknown>)[NOME_COOKIE_SESSAO];
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}
