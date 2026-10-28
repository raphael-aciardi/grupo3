import { HttpStatus, UnauthorizedException, type HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash } from 'bcrypt';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService, MENSAGEM_LOGIN_INCORRETO } from './auth.service';
import { SessoesService } from './sessoes.service';

describe('AuthService', () => {
  let service: AuthService;
  let senhaHash: string;
  const agora = new Date('2026-10-27T12:00:00Z');
  const prisma = {
    usuario: { count: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  };
  const sessoes = { criar: jest.fn(), encerrar: jest.fn(), encerrarOutras: jest.fn() };

  const usuario = (extra: Record<string, unknown> = {}) => ({
    id: 1,
    nome: 'Bruno',
    login: 'admin',
    senhaHash,
    papel: 'ADMIN',
    ativo: true,
    deveTrocarSenha: false,
    tentativasFalhas: 0,
    bloqueadoAte: null,
    criadoEm: agora,
    atualizadoEm: agora,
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

  it('login e senha certos abrem a sessão e devolvem o usuário (sem o hash)', async () => {
    prisma.usuario.findUnique.mockResolvedValue(usuario());
    const resultado = await service.login(' Admin ', 'certa123', agora);
    expect(prisma.usuario.findUnique).toHaveBeenCalledWith({ where: { login: 'admin' } });
    expect(resultado).toEqual({
      usuario: {
        id: 1,
        nome: 'Bruno',
        login: 'admin',
        papel: 'ADMIN',
        ativo: true,
        deveTrocarSenha: false,
        criadoEm: agora.toISOString(),
      },
      token: 'token',
    });
    expect(sessoes.criar).toHaveBeenCalledWith(1, agora);
  });

  it('senha errada é 401 e soma uma falha no banco', async () => {
    prisma.usuario.findUnique.mockResolvedValue(usuario());
    prisma.usuario.update.mockResolvedValue({ tentativasFalhas: 1 });
    await expect(service.login('admin', 'errada', agora)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.usuario.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { tentativasFalhas: { increment: 1 } },
      select: { tentativasFalhas: true },
    });
    expect(sessoes.criar).not.toHaveBeenCalled();
  });

  it('na 5ª senha errada bloqueia por 5 minutos (429)', async () => {
    prisma.usuario.findUnique.mockResolvedValue(usuario({ tentativasFalhas: 4 }));
    prisma.usuario.update.mockResolvedValueOnce({ tentativasFalhas: 5 });
    const erro = (await service
      .login('admin', 'errada', agora)
      .catch((e: unknown) => e)) as HttpException;
    expect(erro.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(prisma.usuario.update).toHaveBeenLastCalledWith({
      where: { id: 1 },
      data: { tentativasFalhas: 0, bloqueadoAte: new Date('2026-10-27T12:05:00Z') },
    });
  });

  it('bloqueado: recusa até a senha certa, sem conferir o hash', async () => {
    prisma.usuario.findUnique.mockResolvedValue(
      usuario({ bloqueadoAte: new Date('2026-10-27T12:03:00Z') }),
    );
    const erro = (await service
      .login('admin', 'certa123', agora)
      .catch((e: unknown) => e)) as HttpException;
    expect(erro.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(erro.getResponse()).toEqual({
      mensagem: 'Muitas tentativas com senha errada. Tente novamente em 3 minutos.',
    });
    expect(sessoes.criar).not.toHaveBeenCalled();
  });

  it('acerto depois de falhas zera a contagem', async () => {
    prisma.usuario.findUnique.mockResolvedValue(usuario({ tentativasFalhas: 3 }));
    await service.login('admin', 'certa123', agora);
    expect(prisma.usuario.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { tentativasFalhas: 0, bloqueadoAte: null },
    });
  });

  it('login inexistente: 401 com a mesma mensagem da senha errada, sem contar falhas', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.usuario.count.mockResolvedValue(1);
    const erro = (await service
      .login('ninguem', 'x', agora)
      .catch((e: unknown) => e)) as UnauthorizedException;
    expect(erro).toBeInstanceOf(UnauthorizedException);
    expect(erro.getResponse()).toEqual({ mensagem: MENSAGEM_LOGIN_INCORRETO });
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });

  it('usuário desativado não entra, mesmo com a senha certa', async () => {
    prisma.usuario.findUnique.mockResolvedValue(usuario({ ativo: false }));
    await expect(service.login('admin', 'certa123', agora)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(sessoes.criar).not.toHaveBeenCalled();
  });

  it('perfil devolve o usuário da sessão', async () => {
    prisma.usuario.findUnique.mockResolvedValue(usuario({ deveTrocarSenha: true }));
    await expect(service.perfil(1)).resolves.toMatchObject({ id: 1, deveTrocarSenha: true });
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
      const { data } = prisma.usuario.update.mock.calls[0][0];
      expect(data.senhaHash as string).toMatch(/^\$2[aby]\$12\$/);
      // Trocar a senha libera quem estava com senha provisória.
      expect(data.deveTrocarSenha).toBe(false);
      expect(sessoes.encerrarOutras).toHaveBeenCalledWith(1, 7);
    });
  });
});
