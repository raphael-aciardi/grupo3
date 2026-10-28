import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, type Produto } from '@prisma/client';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import type { FotoEnviada } from '../../common/upload/multipart';
import { PrismaService } from '../../prisma/prisma.service';
import { SESSAO_ADMIN, SESSAO_OUTRO_VENDEDOR, SESSAO_VENDEDOR } from '../../../test/fixtures';
import { ARMAZENAMENTO_FOTOS } from '../armazenamento/armazenamento-fotos';
import { MENSAGEM_NOME_REPETIDO, ProdutosService } from './produtos.service';

const DONO = { id: 1, nome: 'Bruno' };

function produto(extra: Partial<Produto> = {}): Produto & { usuario: typeof DONO } {
  return {
    id: 1,
    usuarioId: 1,
    nome: 'Cadeira Gamer',
    categoria: 'Móveis',
    fornecedor: 'Flexform',
    descricao: null,
    preco: new Prisma.Decimal('899.90'),
    percentualComissao: new Prisma.Decimal('3.00'),
    fotoUrl: 'foto-antiga',
    ativo: true,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
    usuario: DONO,
    ...extra,
  };
}

const INCLUIR_DONO = { usuario: { select: { id: true, nome: true } } };

describe('ProdutosService', () => {
  let service: ProdutosService;
  const prisma = {
    produto: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const fotos = { salvar: jest.fn(), remover: jest.fn() };
  const foto: FotoEnviada = { conteudo: Buffer.from('x'), tipo: 'image/png', tamanho: 1 };
  const dados = {
    nome: 'Cadeira Gamer',
    categoria: 'Móveis',
    fornecedor: 'Flexform',
    preco: 899.9,
    percentualComissao: 3,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [
        ProdutosService,
        { provide: PrismaService, useValue: prisma },
        { provide: ARMAZENAMENTO_FOTOS, useValue: fotos },
      ],
    }).compile();
    service = modulo.get(ProdutosService);
  });

  it('cria para o usuário da sessão, com a foto do armazenamento, e devolve números no JSON', async () => {
    prisma.produto.findMany.mockResolvedValue([]);
    fotos.salvar.mockResolvedValue('url-nova');
    prisma.produto.create.mockResolvedValue(produto({ fotoUrl: 'url-nova' }));

    const criado = await service.criar(SESSAO_VENDEDOR, dados, foto);

    expect(prisma.produto.create).toHaveBeenCalledWith({
      data: {
        nome: 'Cadeira Gamer',
        categoria: 'Móveis',
        fornecedor: 'Flexform',
        descricao: null,
        preco: '899.9',
        percentualComissao: '3',
        fotoUrl: 'url-nova',
        ativo: true,
        usuarioId: 1,
      },
      include: INCLUIR_DONO,
    });
    expect(criado).toEqual({
      id: 1,
      nome: 'Cadeira Gamer',
      categoria: 'Móveis',
      fornecedor: 'Flexform',
      preco: 899.9,
      percentualComissao: 3,
      fotoUrl: 'url-nova',
      ativo: true,
      dono: DONO,
    });
  });

  it('recusa nome repetido entre os ativos do mesmo dono, sem diferenciar maiúsculas nem acentos', async () => {
    prisma.produto.findMany.mockResolvedValue([{ nome: 'Cadeira Gamer' }]);
    await expect(
      service.criar(SESSAO_VENDEDOR, { ...dados, nome: 'CADÊIRA gamer' }, foto),
    ).rejects.toEqual(new ErroValidacao({ nome: MENSAGEM_NOME_REPETIDO }));
    expect(prisma.produto.findMany).toHaveBeenCalledWith({
      where: { usuarioId: 1, ativo: true },
      select: { nome: true },
    });
    expect(fotos.salvar).not.toHaveBeenCalled();
  });

  it('apaga a foto enviada se o banco falhar', async () => {
    prisma.produto.findMany.mockResolvedValue([]);
    fotos.salvar.mockResolvedValue('url-nova');
    prisma.produto.create.mockRejectedValue(new Error('falha'));
    await expect(service.criar(SESSAO_VENDEDOR, dados, foto)).rejects.toThrow('falha');
    expect(fotos.remover).toHaveBeenCalledWith('url-nova');
  });

  it('ao trocar a foto na edição, apaga a antiga', async () => {
    prisma.produto.findUnique.mockResolvedValue(produto());
    prisma.produto.findMany.mockResolvedValue([]);
    fotos.salvar.mockResolvedValue('url-nova');
    prisma.produto.update.mockResolvedValue(produto({ fotoUrl: 'url-nova' }));

    await service.atualizar(SESSAO_VENDEDOR, 1, dados, foto);

    expect(prisma.produto.findMany).toHaveBeenCalledWith({
      where: { usuarioId: 1, ativo: true, id: { not: 1 } },
      select: { nome: true },
    });
    expect(fotos.remover).toHaveBeenCalledWith('foto-antiga');
  });

  it('edição sem foto mantém a atual', async () => {
    prisma.produto.findUnique.mockResolvedValue(produto());
    prisma.produto.findMany.mockResolvedValue([]);
    prisma.produto.update.mockResolvedValue(produto());
    await service.atualizar(SESSAO_VENDEDOR, 1, dados);
    expect(fotos.salvar).not.toHaveBeenCalled();
    expect(fotos.remover).not.toHaveBeenCalled();
    expect(prisma.produto.update.mock.calls[0][0].data).not.toHaveProperty('fotoUrl');
  });

  it('DELETE desativa em vez de apagar', async () => {
    prisma.produto.findUnique.mockResolvedValue(produto());
    await service.desativar(SESSAO_VENDEDOR, 1);
    expect(prisma.produto.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { ativo: false },
    });
  });

  it('404 para produto inexistente', async () => {
    prisma.produto.findUnique.mockResolvedValue(null);
    await expect(service.desativar(SESSAO_VENDEDOR, 9)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.atualizar(SESSAO_VENDEDOR, 9, dados)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('produto de outro usuário: 404 para o vendedor, 403 para o admin', async () => {
    prisma.produto.findUnique.mockResolvedValue(produto());
    await expect(service.desativar(SESSAO_OUTRO_VENDEDOR, 1)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.atualizar(SESSAO_ADMIN, 1, dados)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.produto.update).not.toHaveBeenCalled();
  });

  it('lista com busca e filtros sem acento/maiúsculas, só os do vendedor', async () => {
    prisma.produto.findMany.mockResolvedValue([
      produto(),
      produto({ id: 2, nome: 'Mouse Sem Fio', categoria: 'Informática', fornecedor: 'Logitech' }),
    ]);
    const porBusca = await service.listar(SESSAO_VENDEDOR, { busca: 'informatica' });
    expect(porBusca.map((p) => p.id)).toEqual([2]);
    const porCategoria = await service.listar(SESSAO_VENDEDOR, { categoria: 'MOVEIS' });
    expect(porCategoria.map((p) => p.id)).toEqual([1]);
    // O filtro de usuário é ignorado para o vendedor.
    await service.listar(SESSAO_VENDEDOR, { ativo: true, usuario: 2 });
    expect(prisma.produto.findMany).toHaveBeenLastCalledWith({
      where: { usuarioId: 1, ativo: true },
      include: INCLUIR_DONO,
      orderBy: { id: 'asc' },
    });
  });

  it('admin lista os produtos de todos, ou de um usuário', async () => {
    prisma.produto.findMany.mockResolvedValue([]);
    await service.listar(SESSAO_ADMIN);
    expect(prisma.produto.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: {} }),
    );
    await service.listar(SESSAO_ADMIN, { usuario: 2 });
    expect(prisma.produto.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { usuarioId: 2 } }),
    );
  });
});
