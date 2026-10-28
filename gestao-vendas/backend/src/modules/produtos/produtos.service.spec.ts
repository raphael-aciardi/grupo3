import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, type Produto } from '@prisma/client';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import type { FotoEnviada } from '../../common/upload/multipart';
import { PrismaService } from '../../prisma/prisma.service';
import { ARMAZENAMENTO_FOTOS } from '../armazenamento/armazenamento-fotos';
import { MENSAGEM_NOME_REPETIDO, ProdutosService } from './produtos.service';

function produto(extra: Partial<Produto> = {}): Produto {
  return {
    id: 1,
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
    ...extra,
  };
}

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

  it('cria com a foto do armazenamento e devolve números no JSON', async () => {
    prisma.produto.findMany.mockResolvedValue([]);
    fotos.salvar.mockResolvedValue('url-nova');
    prisma.produto.create.mockResolvedValue(produto({ fotoUrl: 'url-nova' }));

    const criado = await service.criar(dados, foto);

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
      },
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
    });
  });

  it('recusa nome repetido entre os ativos, sem diferenciar maiúsculas nem acentos', async () => {
    prisma.produto.findMany.mockResolvedValue([{ nome: 'Cadeira Gamer' }]);
    await expect(service.criar({ ...dados, nome: 'CADÊIRA gamer' }, foto)).rejects.toEqual(
      new ErroValidacao({ nome: MENSAGEM_NOME_REPETIDO }),
    );
    expect(fotos.salvar).not.toHaveBeenCalled();
  });

  it('apaga a foto enviada se o banco falhar', async () => {
    prisma.produto.findMany.mockResolvedValue([]);
    fotos.salvar.mockResolvedValue('url-nova');
    prisma.produto.create.mockRejectedValue(new Error('falha'));
    await expect(service.criar(dados, foto)).rejects.toThrow('falha');
    expect(fotos.remover).toHaveBeenCalledWith('url-nova');
  });

  it('ao trocar a foto na edição, apaga a antiga', async () => {
    prisma.produto.findUnique.mockResolvedValue(produto());
    prisma.produto.findMany.mockResolvedValue([]);
    fotos.salvar.mockResolvedValue('url-nova');
    prisma.produto.update.mockResolvedValue(produto({ fotoUrl: 'url-nova' }));

    await service.atualizar(1, dados, foto);

    expect(prisma.produto.findMany).toHaveBeenCalledWith({
      where: { ativo: true, id: { not: 1 } },
      select: { nome: true },
    });
    expect(fotos.remover).toHaveBeenCalledWith('foto-antiga');
  });

  it('edição sem foto mantém a atual', async () => {
    prisma.produto.findUnique.mockResolvedValue(produto());
    prisma.produto.findMany.mockResolvedValue([]);
    prisma.produto.update.mockResolvedValue(produto());
    await service.atualizar(1, dados);
    expect(fotos.salvar).not.toHaveBeenCalled();
    expect(fotos.remover).not.toHaveBeenCalled();
    expect(prisma.produto.update.mock.calls[0][0].data).not.toHaveProperty('fotoUrl');
  });

  it('DELETE desativa em vez de apagar', async () => {
    prisma.produto.findUnique.mockResolvedValue(produto());
    await service.desativar(1);
    expect(prisma.produto.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { ativo: false },
    });
  });

  it('404 para produto inexistente', async () => {
    prisma.produto.findUnique.mockResolvedValue(null);
    await expect(service.desativar(9)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.atualizar(9, dados)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lista com busca e filtros sem acento/maiúsculas', async () => {
    prisma.produto.findMany.mockResolvedValue([
      produto(),
      produto({ id: 2, nome: 'Mouse Sem Fio', categoria: 'Informática', fornecedor: 'Logitech' }),
    ]);
    const porBusca = await service.listar({ busca: 'informatica' });
    expect(porBusca.map((p) => p.id)).toEqual([2]);
    const porCategoria = await service.listar({ categoria: 'MOVEIS' });
    expect(porCategoria.map((p) => p.id)).toEqual([1]);
    await service.listar({ ativo: true });
    expect(prisma.produto.findMany).toHaveBeenLastCalledWith({
      where: { ativo: true },
      orderBy: { id: 'asc' },
    });
  });
});
