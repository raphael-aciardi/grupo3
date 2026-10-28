import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { PrismaService } from '../../prisma/prisma.service';
import {
  deveBloquear,
  estaBloqueado,
  fimDoBloqueio,
  mensagemBloqueio,
  minutosRestantes,
  DURACAO_BLOQUEIO_MS,
} from './domain/bloqueio-login';
import { normalizarLogin } from '../usuarios/domain/regras-usuarios';
import { paraUsuarioResposta, type UsuarioRespostaDto } from '../usuarios/dto/usuario-resposta.dto';
import { conferirSenha, gerarHashSenha } from './domain/senha';
import type { AlterarSenhaDto } from './dto/alterar-senha.dto';
import { SessoesService } from './sessoes.service';

export const MENSAGEM_LOGIN_INCORRETO = 'Login ou senha incorretos.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  /** Hash de uma senha qualquer, para login inexistente gastar o mesmo tempo do bcrypt. */
  private hashFicticio?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessoes: SessoesService,
  ) {}

  /** Compara contra um hash fixo e descarta o resultado: o tempo não denuncia o login. */
  private async gastarTempoDoBcrypt(senha: string): Promise<void> {
    this.hashFicticio ??= gerarHashSenha('senha-ficticia-para-equalizar-o-tempo');
    await conferirSenha(senha, await this.hashFicticio);
  }

  /**
   * Login com login e senha. 401 = login inexistente, usuário inativo ou senha errada
   * (mesma mensagem nos três casos); 429 = bloqueado por 5 minutos depois de 5 senhas
   * erradas seguidas daquele usuário (contagem guardada no banco).
   */
  async login(
    login: string,
    senha: string,
    agora = new Date(),
  ): Promise<{ usuario: UsuarioRespostaDto; token: string }> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { login: normalizarLogin(login) },
    });
    if (!usuario || !usuario.ativo) {
      if ((await this.prisma.usuario.count()) === 0) {
        this.logger.warn('Nenhum usuário cadastrado: rode "npm run seed" no back-end.');
      }
      await this.gastarTempoDoBcrypt(senha);
      throw new UnauthorizedException({ mensagem: MENSAGEM_LOGIN_INCORRETO });
    }

    if (usuario.bloqueadoAte && estaBloqueado(usuario.bloqueadoAte, agora)) {
      throw new HttpException(
        { mensagem: mensagemBloqueio(minutosRestantes(usuario.bloqueadoAte, agora)) },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (!(await conferirSenha(senha, usuario.senhaHash))) {
      // Incremento atômico: duas tentativas simultâneas não se perdem.
      const { tentativasFalhas } = await this.prisma.usuario.update({
        where: { id: usuario.id },
        data: { tentativasFalhas: { increment: 1 } },
        select: { tentativasFalhas: true },
      });
      if (deveBloquear(tentativasFalhas)) {
        await this.prisma.usuario.update({
          where: { id: usuario.id },
          data: { tentativasFalhas: 0, bloqueadoAte: fimDoBloqueio(agora) },
        });
        throw new HttpException(
          { mensagem: mensagemBloqueio(DURACAO_BLOQUEIO_MS / 60_000) },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw new UnauthorizedException({ mensagem: MENSAGEM_LOGIN_INCORRETO });
    }

    if (usuario.tentativasFalhas !== 0 || usuario.bloqueadoAte !== null) {
      await this.prisma.usuario.update({
        where: { id: usuario.id },
        data: { tentativasFalhas: 0, bloqueadoAte: null },
      });
    }
    const token = await this.sessoes.criar(usuario.id, agora);
    return { usuario: paraUsuarioResposta(usuario), token };
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) await this.sessoes.encerrar(token);
  }

  async perfil(usuarioId: number): Promise<UsuarioRespostaDto> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario)
      throw new UnauthorizedException({ mensagem: 'Sua sessão expirou. Entre novamente.' });
    return paraUsuarioResposta(usuario);
  }

  async atualizarPerfil(usuarioId: number, nome: string): Promise<UsuarioRespostaDto> {
    const usuario = await this.prisma.usuario.update({ where: { id: usuarioId }, data: { nome } });
    return paraUsuarioResposta(usuario);
  }

  async alterarSenha(usuarioId: number, sessaoId: number, dados: AlterarSenhaDto): Promise<void> {
    if (dados.novaSenha === dados.senhaAtual) {
      throw new ErroValidacao({ novaSenha: 'A nova senha deve ser diferente da atual' });
    }
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario)
      throw new UnauthorizedException({ mensagem: 'Sua sessão expirou. Entre novamente.' });
    if (!(await conferirSenha(dados.senhaAtual, usuario.senhaHash))) {
      throw new ErroValidacao({ senhaAtual: 'Senha atual incorreta' });
    }
    await this.prisma.usuario.update({
      where: { id: usuarioId },
      // Trocar a senha provisória libera o resto do sistema.
      data: { senhaHash: await gerarHashSenha(dados.novaSenha), deveTrocarSenha: false },
    });
    await this.sessoes.encerrarOutras(usuarioId, sessaoId);
  }
}
