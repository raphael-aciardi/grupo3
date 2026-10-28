import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** Dados da sessão que o guard anexa à requisição. */
export interface SessaoAtual {
  sessaoId: number;
  usuarioId: number;
}

export type RequestComSessao = Request & { sessao?: SessaoAtual };

/** Injeta no handler a sessão do usuário logado (preenchida pelo SessaoGuard). */
export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, contexto: ExecutionContext): SessaoAtual | undefined =>
    contexto.switchToHttp().getRequest<RequestComSessao>().sessao,
);
