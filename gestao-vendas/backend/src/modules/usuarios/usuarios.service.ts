import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Usuario } from '@prisma/client';
import type { SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { contemTexto } from '../../common/util/texto';
import { PrismaService } from '../../prisma/prisma.service';
import { gerarHashSenha } from '../auth/domain/senha';
import { SessoesService } from '../auth/sessoes.service';
import { conferirMudancaDeAcesso, MENSAGEM_LOGIN_EM_USO } from './domain/regras-usuarios';
import type { AtualizarUsuarioDto } from './dto/atualizar-usuario.dto';
import type { CriarUsuarioDto } from './dto/criar-usuario.dto';
import type { FiltroUsuariosDto } from './dto/filtro-usuarios.dto';
import { paraUsuarioResposta, type UsuarioRespostaDto } from './dto/usuario-resposta.dto';

export const MENSAGEM_USUARIO_NAO_ENCONTRADO = 'Usuário não encontrado.';

/** Gestão de usuários pelo administrador (SDD-Usuarios, seções 6.5 e 7.2). */
@Injectable()
export class UsuariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessoes: SessoesService,
  ) {}

  /** Ordenados por nome; a busca no nome ou no login não diferencia maiúsculas nem acentos. */
  async listar(filtro: FiltroUsuariosDto = {}): Promise<UsuarioRespostaDto[]> {
    const usuarios = await this.prisma.usuario.findMany({
      where: {
        ...(filtro.papel ? { papel: filtro.papel } : {}),
        ...(filtro.ativo === undefined ? {} : { ativo: filtro.ativo }),
      },
      orderBy: [{ nome: 'asc' }, { id: 'asc' }],
    });
    const { busca } = filtro;
    return usuarios
      .filter((u) => !busca || contemTexto(u.nome, busca) || contemTexto(u.login, busca))
      .map(paraUsuarioResposta);
  }

  async obter(id: number): Promise<UsuarioRespostaDto> {
    return paraUsuarioResposta(await this.obterOuFalhar(id));
  }

  /** A senha informada é provisória: o usuário troca no primeiro acesso. */
  async criar(dados: CriarUsuarioDto): Promise<UsuarioRespostaDto> {
    const senhaHash = await gerarHashSenha(dados.senha);
    const usuario = await this.comLoginUnico(() =>
      this.prisma.usuario.create({
        data: {
          nome: dados.nome,
          login: dados.login,
          papel: dados.papel,
          senhaHash,
          deveTrocarSenha: true,
        },
      }),
    );
    return paraUsuarioResposta(usuario);
  }

  /**
   * Substitui nome, login e papel (e `ativo`, se vier). Desativar encerra as sessões;
   * reativar zera o bloqueio de login. Nunca deixa o sistema sem admin ativo.
   */
  async atualizar(
    sessao: SessaoAtual,
    id: number,
    dados: AtualizarUsuarioDto,
  ): Promise<UsuarioRespostaDto> {
    const { antes, depois } = await this.prisma.$transaction(async (tx) => {
      const adminsAtivos = await this.travarAdminsAtivos(tx);
      const antes = await tx.usuario.findUnique({ where: { id } });
      if (!antes) throw new NotFoundException({ mensagem: MENSAGEM_USUARIO_NAO_ENCONTRADO });

      const ativo = dados.ativo ?? antes.ativo;
      conferirMudancaDeAcesso({
        ehOProprio: sessao.usuarioId === id,
        antes,
        depois: { papel: dados.papel, ativo },
        adminsAtivos,
      });

      const reativado = !antes.ativo && ativo;
      const depois = await this.comLoginUnico(() =>
        tx.usuario.update({
          where: { id },
          data: {
            nome: dados.nome,
            login: dados.login,
            papel: dados.papel,
            ativo,
            ...(reativado ? { tentativasFalhas: 0, bloqueadoAte: null } : {}),
          },
        }),
      );
      return { antes, depois };
    });

    if (antes.ativo && !depois.ativo) await this.sessoes.encerrarTodas(id);
    return paraUsuarioResposta(depois);
  }

  /** DELETE desativa: o usuário pode ter vendas, então nunca é apagado. */
  async desativar(sessao: SessaoAtual, id: number): Promise<void> {
    const atual = await this.obterOuFalhar(id);
    await this.atualizar(sessao, id, {
      nome: atual.nome,
      login: atual.login,
      papel: atual.papel,
      ativo: false,
    });
  }

  /** Senha provisória definida pelo admin: zera o bloqueio e derruba todas as sessões. */
  async redefinirSenha(id: number, novaSenha: string): Promise<void> {
    await this.obterOuFalhar(id);
    await this.prisma.usuario.update({
      where: { id },
      data: {
        senhaHash: await gerarHashSenha(novaSenha),
        deveTrocarSenha: true,
        tentativasFalhas: 0,
        bloqueadoAte: null,
      },
    });
    await this.sessoes.encerrarTodas(id);
  }

  private async obterOuFalhar(id: number): Promise<Usuario> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException({ mensagem: MENSAGEM_USUARIO_NAO_ENCONTRADO });
    return usuario;
  }

  /**
   * Trava as linhas dos admins ativos até o fim da transação e devolve quantos são:
   * duas mudanças simultâneas não conseguem, juntas, remover o último admin.
   */
  private async travarAdminsAtivos(tx: Prisma.TransactionClient): Promise<number> {
    const linhas = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM usuario WHERE papel = 'ADMIN'::"Papel" AND ativo = true FOR UPDATE`;
    return linhas.length;
  }

  /** O índice UNIQUE garante o login único; o erro do Prisma vira 400 no campo login. */
  private async comLoginUnico<T>(operacao: () => Promise<T>): Promise<T> {
    try {
      return await operacao();
    } catch (erro) {
      if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        throw new ErroValidacao({ login: MENSAGEM_LOGIN_EM_USO });
      }
      throw erro;
    }
  }
}
