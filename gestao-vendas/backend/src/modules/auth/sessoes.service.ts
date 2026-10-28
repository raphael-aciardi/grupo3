import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { deveRenovar, expiracaoAPartirDe, gerarTokenSessao, hashToken } from './domain/sessao';

export interface SessaoValida {
  sessaoId: number;
  usuarioId: number;
  /** true quando a expiração foi empurrada (o cookie deve ser regravado). */
  renovada: boolean;
}

/**
 * Sessões guardadas no PostgreSQL (a API é serverless, sem memória entre chamadas).
 * O cookie leva um token aleatório; o banco guarda só o SHA-256 dele.
 */
@Injectable()
export class SessoesService {
  constructor(private readonly prisma: PrismaService) {}

  async criar(usuarioId: number, agora = new Date()): Promise<string> {
    const token = gerarTokenSessao();
    await this.prisma.$transaction([
      // Faxina: sessões vencidas não servem para nada.
      this.prisma.sessao.deleteMany({ where: { expiraEm: { lte: agora } } }),
      this.prisma.sessao.create({
        data: { tokenHash: hashToken(token), usuarioId, expiraEm: expiracaoAPartirDe(agora) },
      }),
    ]);
    return token;
  }

  /** Confere o token e renova a expiração (30 minutos sem uso). */
  async validar(token: string, agora = new Date()): Promise<SessaoValida | null> {
    const sessao = await this.prisma.sessao.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!sessao || sessao.expiraEm.getTime() <= agora.getTime()) return null;

    let renovada = false;
    if (deveRenovar(sessao.expiraEm, agora)) {
      await this.prisma.sessao.update({
        where: { id: sessao.id },
        data: { expiraEm: expiracaoAPartirDe(agora) },
      });
      renovada = true;
    }
    return { sessaoId: sessao.id, usuarioId: sessao.usuarioId, renovada };
  }

  async encerrar(token: string): Promise<void> {
    await this.prisma.sessao.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  /** Depois de trocar a senha, derruba as outras sessões abertas. */
  async encerrarOutras(usuarioId: number, sessaoAtualId: number): Promise<void> {
    await this.prisma.sessao.deleteMany({ where: { usuarioId, id: { not: sessaoAtualId } } });
  }
}
