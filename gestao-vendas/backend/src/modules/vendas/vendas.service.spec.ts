import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, type Produto } from '@prisma/client';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import type { FotoEnviada } from '../../common/upload/multipart';
import { PrismaService } from '../../prisma/prisma.service';
import { SESSAO_ADMIN, SESSAO_OUTRO_VENDEDOR, SESSAO_VENDEDOR } from '../../../test/fixtures';
import { ARMAZENAMENTO_FOTOS } from '../armazenamento/armazenamento-fotos';
import { ProdutosService } from '../produtos/produtos.service';
import { VendasService } from './vendas.service';

const D = (v: string | number) => new Prisma.Decimal(v);

const produto: Produto = {
  id: 1,
  usuarioId: 1,
  nome: 'Notebook Dell Inspiron',
  categoria: 'Informática',
  fornecedor: 'Dell',
  descricao: null,
  preco: D('3500.00'),
  percentualComissao: D('5.00'),
  fotoUrl: 'https://exemplo.public.blob.vercel-storage.com/produtos/a.png',
  ativo: true,
  criadoEm: new Date(),
  atualizadoEm: new Date(),
};

function vendaCompleta(extra: Record<string, unknown> = {}) {
  return {
    id: 10,
    usuarioId: 1,
    produtoId: 1,
    dataVenda: new Date('2026-10-20T00:00:00Z'),
    quantidade: 1,
    valorUnitario: D('2500.00'),
    valorTotal: D('2500.00'),
    fotoUrl: null,
    observacao: null,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
    produto,
    usuario: { id: 1, nome: 'Bruno' },
    comissao: {
      id: 10,
      vendaId: 10,
      percentual: D('5.00'),
      valor: D('125.00'),
      status: 'PENDENTE',
      dataRecebimento: null,
    },
    ...extra,
  };
}

describe('VendasService', () => {
  let service: VendasService;
  const tx = {
    venda: { create: jest.fn(), update: jest.fn(), findUniqueOrThrow: jest.fn() },
    comissao: { create: jest.fn(), upsert: jest.fn() },
  };
  const prisma = {
    venda: { findMany: jest.fn(), findUnique: jest.fn(), delete: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const produtos = { buscarPorId: jest.fn(), fornecedoresIguaisA: jest.fn() };
  const fotos = { salvar: jest.fn(), remover: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [
        VendasService,
        { provide: PrismaService, useValue: prisma },
        { provide: ProdutosService, useValue: produtos },
        { provide: ARMAZENAMENTO_FOTOS, useValue: fotos },
      ],
    }).compile();
    service = modulo.get(VendasService);
    tx.venda.create.mockResolvedValue({ id: 10 });
    tx.venda.findUniqueOrThrow.mockResolvedValue(vendaCompleta());
  });

  const dados = { produtoId: 1, dataVenda: '2026-10-20', quantidade: 1, valorUnitario: 2500 };

  describe('registrar', () => {
    it('cria venda e comissão na mesma transação, copiando o percentual do produto', async () => {
      produtos.buscarPorId.mockResolvedValue(produto);
      const resposta = await service.registrar(SESSAO_VENDEDOR, dados);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.venda.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          usuarioId: 1,
          produtoId: 1,
          quantidade: 1,
          valorUnitario: '2500',
          valorTotal: '2500.00',
          observacao: null,
          fotoUrl: null,
        }),
      });
      expect(tx.comissao.create).toHaveBeenCalledWith({
        data: {
          vendaId: 10,
          percentual: produto.percentualComissao,
          valor: '125.00',
          status: 'PENDENTE',
          dataRecebimento: null,
        },
      });
      // JSON no formato VendaDetalhada do front (números, datas AAAA-MM-DD, campos opcionais omitidos).
      expect(resposta).toEqual({
        id: 10,
        produtoId: 1,
        dataVenda: '2026-10-20',
        quantidade: 1,
        valorUnitario: 2500,
        valorTotal: 2500,
        produtoNome: 'Notebook Dell Inspiron',
        produtoCategoria: 'Informática',
        produtoFornecedor: 'Dell',
        produtoFotoUrl: produto.fotoUrl,
        comissao: { id: 10, vendaId: 10, percentual: 5, valor: 125, status: 'PENDENTE' },
        dono: { id: 1, nome: 'Bruno' },
      });
    });

    it('com statusComissao RECEBIDA, a data de recebimento é a data da venda', async () => {
      produtos.buscarPorId.mockResolvedValue(produto);
      await service.registrar(SESSAO_VENDEDOR, { ...dados, statusComissao: 'RECEBIDA' });
      expect(tx.comissao.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          status: 'RECEBIDA',
          dataRecebimento: new Date('2026-10-20T00:00:00.000Z'),
        }),
      });
    });

    it('recusa produto inexistente ou inativo', async () => {
      produtos.buscarPorId.mockResolvedValue({ ...produto, ativo: false });
      await expect(service.registrar(SESSAO_VENDEDOR, dados)).rejects.toEqual(
        new ErroValidacao({ produtoId: 'Escolha um produto ativo' }),
      );
      produtos.buscarPorId.mockResolvedValue(null);
      await expect(service.registrar(SESSAO_VENDEDOR, dados)).rejects.toBeInstanceOf(ErroValidacao);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('recusa produto de outro usuário como se não existisse (inclusive para o admin)', async () => {
      produtos.buscarPorId.mockResolvedValue(produto);
      await expect(service.registrar(SESSAO_OUTRO_VENDEDOR, dados)).rejects.toEqual(
        new ErroValidacao({ produtoId: 'Escolha um produto ativo' }),
      );
      await expect(service.registrar(SESSAO_ADMIN, dados)).rejects.toBeInstanceOf(ErroValidacao);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('envia a foto ao armazenamento e a apaga se o banco falhar', async () => {
      produtos.buscarPorId.mockResolvedValue(produto);
      fotos.salvar.mockResolvedValue('url-da-foto');
      tx.comissao.create.mockRejectedValueOnce(new Error('falha no banco'));
      const foto: FotoEnviada = { conteudo: Buffer.from('x'), tipo: 'image/png', tamanho: 1 };

      await expect(service.registrar(SESSAO_VENDEDOR, dados, foto)).rejects.toThrow(
        'falha no banco',
      );
      expect(fotos.salvar).toHaveBeenCalledWith(foto, 'vendas');
      expect(fotos.remover).toHaveBeenCalledWith('url-da-foto');
    });
  });

  describe('atualizar', () => {
    it('recalcula a comissão com o percentual GUARDADO, não o atual do produto', async () => {
      prisma.venda.findUnique.mockResolvedValue(vendaCompleta());
      // O produto passou a pagar 10%, mas a venda foi feita com 5%.
      produtos.buscarPorId.mockResolvedValue({ ...produto, percentualComissao: D('10.00') });

      await service.atualizar(SESSAO_VENDEDOR, 10, { ...dados, valorUnitario: 3000 });

      expect(tx.comissao.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { vendaId: 10 }, update: { valor: '150.00' } }),
      );
      expect(tx.venda.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ valorTotal: '3000.00' }) }),
      );
    });

    it('troca a foto e apaga a antiga', async () => {
      prisma.venda.findUnique.mockResolvedValue(vendaCompleta({ fotoUrl: 'antiga' }));
      produtos.buscarPorId.mockResolvedValue(produto);
      fotos.salvar.mockResolvedValue('nova');
      const foto: FotoEnviada = { conteudo: Buffer.from('x'), tipo: 'image/png', tamanho: 1 };

      await service.atualizar(SESSAO_VENDEDOR, 10, dados, foto);

      expect(tx.venda.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ fotoUrl: 'nova' }) }),
      );
      expect(fotos.remover).toHaveBeenCalledWith('antiga');
    });

    it('404 para venda inexistente', async () => {
      prisma.venda.findUnique.mockResolvedValue(null);
      await expect(service.atualizar(SESSAO_VENDEDOR, 99, dados)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('venda de outro usuário: 404 para o vendedor, 403 para o admin', async () => {
      prisma.venda.findUnique.mockResolvedValue(vendaCompleta());
      await expect(service.atualizar(SESSAO_OUTRO_VENDEDOR, 10, dados)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(service.atualizar(SESSAO_ADMIN, 10, dados)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('não troca para um produto de outro dono', async () => {
      prisma.venda.findUnique.mockResolvedValue(vendaCompleta());
      produtos.buscarPorId.mockResolvedValue({ ...produto, id: 2, usuarioId: 2 });
      await expect(
        service.atualizar(SESSAO_VENDEDOR, 10, { ...dados, produtoId: 2 }),
      ).rejects.toEqual(new ErroValidacao({ produtoId: 'Escolha um produto ativo' }));
    });
  });

  describe('listar', () => {
    it('filtra por período, produto, status e fornecedor (sem acento/maiúsculas)', async () => {
      prisma.venda.findMany.mockResolvedValue([vendaCompleta()]);
      produtos.fornecedoresIguaisA.mockResolvedValue(['Dell']);

      const vendas = await service.listar(SESSAO_VENDEDOR, {
        de: '2026-10-01',
        ate: '2026-10-31',
        produto: 1,
        fornecedor: 'DELL',
        status: 'PENDENTE',
      });

      expect(vendas).toHaveLength(1);
      expect(produtos.fornecedoresIguaisA).toHaveBeenCalledWith('DELL', { usuarioId: 1 });
      expect(prisma.venda.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            usuarioId: 1,
            dataVenda: {
              gte: new Date('2026-10-01T00:00:00Z'),
              lte: new Date('2026-10-31T00:00:00Z'),
            },
            produtoId: 1,
            comissao: { is: { status: 'PENDENTE' } },
            produto: { is: { fornecedor: { in: ['Dell'] } } },
          },
          orderBy: [{ dataVenda: 'desc' }, { id: 'desc' }],
        }),
      );
    });

    it('fornecedor sem cadastro devolve lista vazia sem consultar vendas', async () => {
      produtos.fornecedoresIguaisA.mockResolvedValue([]);
      await expect(service.listar(SESSAO_VENDEDOR, { fornecedor: 'Ninguém' })).resolves.toEqual([]);
      expect(prisma.venda.findMany).not.toHaveBeenCalled();
    });

    it('recusa período invertido', async () => {
      await expect(
        service.listar(SESSAO_VENDEDOR, { de: '2026-10-31', ate: '2026-10-01' }),
      ).rejects.toBeInstanceOf(ErroValidacao);
    });

    it('admin vê as vendas de todos, ou só as do usuário filtrado', async () => {
      prisma.venda.findMany.mockResolvedValue([]);
      await service.listar(SESSAO_ADMIN);
      expect(prisma.venda.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({ where: {} }),
      );
      await service.listar(SESSAO_ADMIN, { usuario: 2 });
      expect(prisma.venda.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({ where: { usuarioId: 2 } }),
      );
    });
  });

  describe('excluir', () => {
    it('apaga a venda (a comissão vai em cascata) e a foto', async () => {
      prisma.venda.findUnique.mockResolvedValue({ fotoUrl: 'foto', usuarioId: 1 });
      await service.excluir(SESSAO_VENDEDOR, 10);
      expect(prisma.venda.delete).toHaveBeenCalledWith({ where: { id: 10 } });
      expect(fotos.remover).toHaveBeenCalledWith('foto');
    });

    it('404 para venda inexistente', async () => {
      prisma.venda.findUnique.mockResolvedValue(null);
      await expect(service.excluir(SESSAO_VENDEDOR, 99)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('venda de outro usuário não é excluída', async () => {
      prisma.venda.findUnique.mockResolvedValue({ fotoUrl: null, usuarioId: 1 });
      await expect(service.excluir(SESSAO_OUTRO_VENDEDOR, 10)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(service.excluir(SESSAO_ADMIN, 10)).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.venda.delete).not.toHaveBeenCalled();
    });
  });
});
