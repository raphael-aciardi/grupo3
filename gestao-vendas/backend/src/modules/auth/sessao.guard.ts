import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { ROTA_PUBLICA } from '../../common/decorators/publico.decorator';
import type { RequestComSessao } from '../../common/decorators/usuario-atual.decorator';
import type { Configuracao } from '../../config/configuracao';
import { apagarCookieSessao, gravarCookieSessao, lerCookieSessao } from './cookie-sessao';
import { SessoesService } from './sessoes.service';

export const MENSAGEM_SESSAO_EXPIRADA = 'Sua sessão expirou. Entre novamente.';

/** Guard global: toda rota exige sessão ativa, menos as marcadas com @Publico(). */
@Injectable()
export class SessaoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessoes: SessoesService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publica = this.reflector.getAllAndOverride<boolean>(ROTA_PUBLICA, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publica) return true;

    const http = contexto.switchToHttp();
    const req = http.getRequest<RequestComSessao>();
    const res = http.getResponse<Response>();
    const producao = this.config.getOrThrow<Configuracao>('app').producao;

    const token = lerCookieSessao(req.cookies);
    if (!token) throw new UnauthorizedException({ mensagem: MENSAGEM_SESSAO_EXPIRADA });

    const sessao = await this.sessoes.validar(token);
    if (!sessao) {
      apagarCookieSessao(res, producao);
      throw new UnauthorizedException({ mensagem: MENSAGEM_SESSAO_EXPIRADA });
    }
    if (sessao.renovada) gravarCookieSessao(res, token, producao);
    req.sessao = { sessaoId: sessao.sessaoId, usuarioId: sessao.usuarioId };
    return true;
  }
}
