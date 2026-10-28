import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import {
  PERMITIDO_SEM_TROCAR_SENHA,
  SOMENTE_ADMIN,
} from '../../common/decorators/acesso.decorator';
import { ROTA_PUBLICA } from '../../common/decorators/publico.decorator';
import type { RequestComSessao } from '../../common/decorators/usuario-atual.decorator';
import type { Configuracao } from '../../config/configuracao';
import { apagarCookieSessao, gravarCookieSessao, lerCookieSessao } from './cookie-sessao';
import { SessoesService } from './sessoes.service';

export const MENSAGEM_SESSAO_EXPIRADA = 'Sua sessão expirou. Entre novamente.';
export const CODIGO_TROCA_DE_SENHA = 'TROCA_DE_SENHA_OBRIGATORIA';
export const MENSAGEM_TROCA_DE_SENHA = 'Troque sua senha para continuar.';
export const MENSAGEM_SOMENTE_ADMIN = 'Acesso restrito ao administrador.';

/**
 * Guard global: toda rota exige sessão ativa, menos as marcadas com @Publico().
 * Com sessão, ainda barra (403) quem tem senha provisória fora das rotas de troca
 * (@PermitidoSemTrocarSenha) e quem não é ADMIN nas rotas @SomenteAdmin().
 * Tudo num guard só, para não depender da ordem de vários APP_GUARD.
 */
@Injectable()
export class SessaoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessoes: SessoesService,
    private readonly config: ConfigService,
  ) {}

  private marcada(chave: string, contexto: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean>(chave, [
        contexto.getHandler(),
        contexto.getClass(),
      ]) === true
    );
  }

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    if (this.marcada(ROTA_PUBLICA, contexto)) return true;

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
    req.sessao = {
      sessaoId: sessao.sessaoId,
      usuarioId: sessao.usuarioId,
      papel: sessao.papel,
      deveTrocarSenha: sessao.deveTrocarSenha,
    };

    if (sessao.deveTrocarSenha && !this.marcada(PERMITIDO_SEM_TROCAR_SENHA, contexto)) {
      throw new ForbiddenException({
        codigo: CODIGO_TROCA_DE_SENHA,
        mensagem: MENSAGEM_TROCA_DE_SENHA,
      });
    }
    if (this.marcada(SOMENTE_ADMIN, contexto) && sessao.papel !== 'ADMIN') {
      throw new ForbiddenException({ mensagem: MENSAGEM_SOMENTE_ADMIN });
    }
    return true;
  }
}
