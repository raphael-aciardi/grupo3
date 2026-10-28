import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, type Usuario } from '@prisma/client';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { PrismaService } from '../../prisma/prisma.service';
import { SESSAO_ADMIN } from '../../../test/fixtures';
import { SessoesService } from '../auth/sessoes.service';
import { MENSAGEM_LOGIN_EM_USO, MENSAGEM_ULTIMO_ADMIN } from './domain/regras-usuarios';
import { UsuariosService } from './usuarios.service';

const agora = new Date('2026-10-27T12:00:00Z');

function usuario(extra: Partial<Usuario> = {}): Usuario {
  return {
    id: 2,
    nome: 'Ana Souza',
    login: 'ana',
    senhaHash: 'hash',
    papel: 'VENDEDOR',
    ativo: true,
    deveTrocarSenha: false,
    tentativasFalhas: 0,
    bloqueadoAte: null,
    criadoEm: agora,
    atualizadoEm: agora,
    ...extra,
  };
}

function loginRepetido(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'teste',
  });
}

describe('UsuariosService', () => {
  let service: UsuariosService;
  const tx = {
    $queryRaw: jest.fn(),
    usuario: { findUnique: jest.fn(), update: jest.fn() },
  };
  const prisma = {
    usuario: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const sessoes = { encerrarTodas: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [
        UsuariosService,
        { provide: PrismaService, useValue: prisma },
        { provide: SessoesService, useValue: sessoes },
      ],
    }).compile();
    service = modulo.get(UsuariosService);
    // Por padrão há 2 admins ativos (o da sessão, id 3, e outro).
    tx.$queryRaw.mockResolvedValue([{ id: 3 }, { id: 4 }]);
  });

  it('cria com senha provisória (hash bcrypt) e devolve sem o hash', async () => {
    prisma.usuario.create.mockResolvedValue(usuario({ deveTrocarSenha: true }));
    const criado = await service.criar({
      nome: 'Ana Souza',
      login: 'ana',
      papel: 'VENDEDOR',
      senha: 'provisoria',
    });
    const { data } = prisma.usuario.create.mock.calls[0][0];
    expect(data).toMatchObject({ login: 'ana', papel: 'VENDEDOR', deveTrocarSenha: true });
    expect(data.senhaHash as string).toMatch(/^\$2[aby]\$12\$/);
    expect(criado).not.toHaveProperty('senhaHash');
    expect(criado.deveTrocarSenha).toBe(true);
  });

  it('login repetido é 400 no campo login', async () => {
    prisma.usuario.create.mockRejectedValue(loginRepetido());
    await expect(
      service.criar({ nome: 'Ana', login: 'ana', papel: 'VENDEDOR', senha: 'provisoria' }),
    ).rejects.toEqual(new ErroValidacao({ login: MENSAGEM_LOGIN_EM_USO }));
  });

  it('lista com busca no nome ou login, sem diferenciar acentos', async () => {
    prisma.usuario.findMany.mockResolvedValue([
      usuario(),
      usuario({ id: 5, nome: 'José Lima', login: 'jose' }),
    ]);
    const lista = await service.listar({ busca: 'JOSE', ativo: true });
    expect(lista.map((u) => u.id)).toEqual([5]);
    expect(prisma.usuario.findMany).toHaveBeenCalledWith({
      where: { ativo: true },
      orderBy: [{ nome: 'asc' }, { id: 'asc' }],
    });
  });

  it('desativar encerra as sessões do usuário', async () => {
    prisma.usuario.findUnique.mockResolvedValue(usuario());
    tx.usuario.findUnique.mockResolvedValue(usuario());
    tx.usuario.update.mockResolvedValue(usuario({ ativo: false }));

    await service.desativar(SESSAO_ADMIN, 2);

    expect(tx.usuario.update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { nome: 'Ana Souza', login: 'ana', papel: 'VENDEDOR', ativo: false },
    });
    expect(sessoes.encerrarTodas).toHaveBeenCalledWith(2);
  });

  it('reativar zera o bloqueio de login e não mexe nas sessões', async () => {
    tx.usuario.findUnique.mockResolvedValue(usuario({ ativo: false, tentativasFalhas: 3 }));
    tx.usuario.update.mockResolvedValue(usuario());
    await service.atualizar(SESSAO_ADMIN, 2, {
      nome: 'Ana Souza',
      login: 'ana',
      papel: 'VENDEDOR',
      ativo: true,
    });
    expect(tx.usuario.update.mock.calls[0][0].data).toMatchObject({
      ativo: true,
      tentativasFalhas: 0,
      bloqueadoAte: null,
    });
    expect(sessoes.encerrarTodas).not.toHaveBeenCalled();
  });

  it('não rebaixa o último admin ativo', async () => {
    tx.$queryRaw.mockResolvedValue([{ id: 4 }]);
    tx.usuario.findUnique.mockResolvedValue(usuario({ id: 4, papel: 'ADMIN' }));
    await expect(
      service.atualizar(SESSAO_ADMIN, 4, { nome: 'Outro', login: 'outro', papel: 'VENDEDOR' }),
    ).rejects.toEqual(new ErroValidacao({ papel: MENSAGEM_ULTIMO_ADMIN }));
    expect(tx.usuario.update).not.toHaveBeenCalled();
  });

  it('o admin não desativa a si mesmo', async () => {
    tx.usuario.findUnique.mockResolvedValue(usuario({ id: 3, papel: 'ADMIN' }));
    await expect(
      service.atualizar(SESSAO_ADMIN, 3, {
        nome: 'Eu',
        login: 'eu',
        papel: 'ADMIN',
        ativo: false,
      }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('404 para usuário inexistente', async () => {
    tx.usuario.findUnique.mockResolvedValue(null);
    prisma.usuario.findUnique.mockResolvedValue(null);
    await expect(
      service.atualizar(SESSAO_ADMIN, 9, { nome: 'X', login: 'xxx', papel: 'VENDEDOR' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.obter(9)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.redefinirSenha(9, 'nova-senha')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('redefinir senha: provisória, zera o bloqueio e derruba todas as sessões', async () => {
    prisma.usuario.findUnique.mockResolvedValue(usuario({ tentativasFalhas: 4 }));
    await service.redefinirSenha(2, 'nova-senha');
    const { data } = prisma.usuario.update.mock.calls[0][0];
    expect(data).toMatchObject({ deveTrocarSenha: true, tentativasFalhas: 0, bloqueadoAte: null });
    expect(sessoes.encerrarTodas).toHaveBeenCalledWith(2);
  });
});
