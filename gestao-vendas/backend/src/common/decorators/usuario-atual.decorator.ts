import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Papel } from '@prisma/client';
import type { Request } from 'express';

/** Dados da sessão que o guard anexa à requisição (relidos do banco a cada chamada). */
export interface SessaoAtual {
  sessaoId: number;
  usuarioId: number;
  papel: Papel;
  /** Senha provisória: só as rotas de troca de senha ficam liberadas. */
  deveTrocarSenha: boolean;
}

export type RequestComSessao = Request & { sessao?: SessaoAtual };

/** Injeta no handler a sessão do usuário logado (preenchida pelo SessaoGuard). */
export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, contexto: ExecutionContext): SessaoAtual | undefined =>
    contexto.switchToHttp().getRequest<RequestComSessao>().sessao,
);
