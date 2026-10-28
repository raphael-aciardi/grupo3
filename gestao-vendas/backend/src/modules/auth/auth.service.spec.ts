import { HttpStatus, UnauthorizedException, type HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash } from 'bcrypt';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from './auth.service';
import { SessoesService } from './sessoes.service';

describe('AuthService', () => {
  let service: AuthService;
  let senhaHash: string;
  const agora = new Date('2026-10-27T12:00:00Z');
  const prisma = {
    usuario: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  };
  const sessoes = { criar: jest.fn(), encerrar: jest.fn(), encerrarOutras: jest.fn() };

  const usuario = (extra: Record<string, unknown> = {}) => ({
    id: 1,
    nome: 'Bruno',
    senhaHash,
    tentativasFalhas: 0,
    bloqueadoAte: null,
    criadoEm: agora,
    ...extra,
  });

  beforeAll(async () => {
    senhaHash = await hash('certa123', 4); // custo baixo só no teste
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: SessoesService, useValue: sessoes },
      ],
    }).compile();
    service = modulo.get(AuthService);
    sessoes.criar.mockResolvedValue('token');
  });

  it('senha certa abre a sessão e devolve { id, nome } (sem o hash)', async () => {
    prisma.usuario.findFirst.mockResolvedValue(usuario());
    const resultado = await service.login('certa123', agora);
    expect(resultado).toEqual({ usuario: { id: 1, nome: 'Bruno' }, token: 'token' });
    expect(sessoes.criar).toHaveBeenCalledWith(1, agora);
  });

  it('senha errada é 401 e soma uma falha no banco', async () => {
    prisma.usuario.findFirst.mockResolvedValue(usuario());
    prisma.usuario.update.mockResolvedValue({ tentativasFalhas: 1 });
    await expect(service.login('errada', agora)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.usuario.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { tentativasFalhas: { increment: 1 } },
      select: { tentativasFalhas: true },
    });
    expect(sessoes.criar).not.toHaveBeenCalled();
  });

  it('na 5ª senha errada bloqueia por 5 minutos (429)', async () => {
    prisma.usuario.findFirst.mockResolvedValue(usuario({ tentativasFalhas: 4 }));
    prisma.usuario.update.mockResolvedValueOnce({ tentativasFalhas: 5 });
    const erro = (await service.login('errada', agora).catch((e: unknown) => e)) as HttpException;
    expect(erro.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(prisma.usuario.update).toHaveBeenLastCalledWith({
      where: { id: 1 },
      data: { tentativasFalhas: 0, bloqueadoAte: new Date('2026-10-27T12:05:00Z') },
    });
  });

  it('bloqueado: recusa até a senha certa, sem conferir o hash', async () => {
    prisma.usuario.findFirst.mockResolvedValue(
      usuario({ bloqueadoAte: new Date('2026-10-27T12:03:00Z') }),
    );
    const erro = (await service.login('certa123', agora).catch((e: unknown) => e)) as HttpException;
    expect(erro.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(erro.getResponse()).toEqual({
      mensagem: 'Muitas tentativas com senha errada. Tente novamente em 3 minutos.',
    });
    expect(sessoes.criar).not.toHaveBeenCalled();
  });

  it('acerto depois de falhas zera a contagem', async () => {
    prisma.usuario.findFirst.mockResolvedValue(usuario({ tentativasFalhas: 3 }));
    await service.login('certa123', agora);
    expect(prisma.usuario.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { tentativasFalhas: 0, bloqueadoAte: null },
    });
  });

  it('sem usuário cadastrado responde 401', async () => {
    prisma.usuario.findFirst.mockResolvedValue(null);
    await expect(service.login('x', agora)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  describe('alterarSenha', () => {
    it('senha atual errada é 400 no campo senhaAtual', async () => {
      prisma.usuario.findUnique.mockResolvedValue(usuario());
      await expect(
        service.alterarSenha(1, 7, { senhaAtual: 'errada', novaSenha: 'nova-senha' }),
      ).rejects.toEqual(new ErroValidacao({ senhaAtual: 'Senha atual incorreta' }));
    });

    it('nova igual à atual é 400 no campo novaSenha', async () => {
      await expect(
        service.alterarSenha(1, 7, { senhaAtual: 'certa123', novaSenha: 'certa123' }),
      ).rejects.toBeInstanceOf(ErroValidacao);
    });

    it('grava o novo hash e encerra as outras sessões', async () => {
      prisma.usuario.findUnique.mockResolvedValue(usuario());
      await service.alterarSenha(1, 7, { senhaAtual: 'certa123', novaSenha: 'nova-senha' });
      const gravado = prisma.usuario.update.mock.calls[0][0].data.senhaHash as string;
      expect(gravado).toMatch(/^\$2[aby]\$12\$/);
      expect(sessoes.encerrarOutras).toHaveBeenCalledWith(1, 7);
    });
  });
});
