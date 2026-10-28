import { Body, Controller, HttpCode, HttpStatus, Post, Put, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Publico } from '../../common/decorators/publico.decorator';
import { UsuarioAtual, type SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import type { Configuracao } from '../../config/configuracao';
import { AuthService } from './auth.service';
import { apagarCookieSessao, gravarCookieSessao, lerCookieSessao } from './cookie-sessao';
import { AlterarSenhaDto } from './dto/alterar-senha.dto';
import { AtualizarPerfilDto } from './dto/atualizar-perfil.dto';
import { LoginDto } from './dto/login.dto';
import { UsuarioRespostaDto } from './dto/usuario-resposta.dto';

@ApiTags('Autenticação')
@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  private get producao(): boolean {
    return this.config.getOrThrow<Configuracao>('app').producao;
  }

  @Publico()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: UsuarioRespostaDto, description: 'Abre a sessão (cookie HttpOnly)' })
  @ApiUnauthorizedResponse({ description: 'Senha incorreta' })
  @ApiTooManyRequestsResponse({ description: 'Bloqueado por 5 minutos após 5 senhas erradas' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UsuarioRespostaDto> {
    const { usuario, token } = await this.auth.login(dto.senha);
    gravarCookieSessao(res, token, this.producao);
    return usuario;
  }

  @Publico()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Encerra a sessão' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(lerCookieSessao(req.cookies));
    apagarCookieSessao(res, this.producao);
  }

  @ApiCookieAuth()
  @Put('usuario')
  @ApiOkResponse({ type: UsuarioRespostaDto })
  atualizarPerfil(
    @UsuarioAtual() sessao: SessaoAtual,
    @Body() dto: AtualizarPerfilDto,
  ): Promise<UsuarioRespostaDto> {
    return this.auth.atualizarPerfil(sessao.usuarioId, dto.nome);
  }

  @ApiCookieAuth()
  @Put('usuario/senha')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Senha trocada; as outras sessões são encerradas' })
  alterarSenha(@UsuarioAtual() sessao: SessaoAtual, @Body() dto: AlterarSenhaDto): Promise<void> {
    return this.auth.alterarSenha(sessao.usuarioId, sessao.sessaoId, dto);
  }
}
