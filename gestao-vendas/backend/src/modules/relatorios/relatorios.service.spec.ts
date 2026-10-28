import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { PrismaService } from '../../prisma/prisma.service';
import { SESSAO_ADMIN, SESSAO_VENDEDOR } from '../../../test/fixtures';
import { RelatoriosService } from './relatorios.service';

describe('RelatoriosService.resumo', () => {
  let service: RelatoriosService;
  const prisma = { venda: { aggregate: jest.fn() }, comissao: { groupBy: jest.fn() } };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [RelatoriosService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = modulo.get(RelatoriosService);
  });

  it('soma pendente, recebido, total vendido e quantidade no período', async () => {
    prisma.venda.aggregate.mockResolvedValue({
      _sum: { valorTotal: new Prisma.Decimal('5500.10') },
      _count: { _all: 3 },
    });
    prisma.comissao.groupBy.mockResolvedValue([
      { status: 'PENDENTE', _sum: { valor: new Prisma.Decimal('150.03') } },
      { status: 'RECEBIDA', _sum: { valor: new Prisma.Decimal('125.00') } },
    ]);

    const resumo = await service.resumo(SESSAO_VENDEDOR, { de: '2026-10-01', ate: '2026-10-31' });

    expect(resumo).toEqual({
      totalPendente: 150.03,
      totalRecebido: 125,
      totalVendido: 5500.1,
      quantidadeVendas: 3,
    });
    // O vendedor soma só as próprias vendas.
    const where = {
      usuarioId: 1,
      dataVenda: {
        gte: new Date('2026-10-01T00:00:00Z'),
        lte: new Date('2026-10-31T00:00:00Z'),
      },
    };
    expect(prisma.venda.aggregate).toHaveBeenCalledWith(expect.objectContaining({ where }));
    expect(prisma.comissao.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { venda: { is: where } } }),
    );
  });

  it('sem vendas devolve zeros', async () => {
    prisma.venda.aggregate.mockResolvedValue({ _sum: { valorTotal: null }, _count: { _all: 0 } });
    prisma.comissao.groupBy.mockResolvedValue([]);
    await expect(service.resumo(SESSAO_VENDEDOR)).resolves.toEqual({
      totalPendente: 0,
      totalRecebido: 0,
      totalVendido: 0,
      quantidadeVendas: 0,
    });
  });

  it('recusa período invertido', async () => {
    await expect(
      service.resumo(SESSAO_VENDEDOR, { de: '2026-11-01', ate: '2026-10-01' }),
    ).rejects.toBeInstanceOf(ErroValidacao);
  });

  it('admin soma as vendas de todos, ou só as do usuário filtrado', async () => {
    prisma.venda.aggregate.mockResolvedValue({ _sum: { valorTotal: null }, _count: { _all: 0 } });
    prisma.comissao.groupBy.mockResolvedValue([]);
    await service.resumo(SESSAO_ADMIN);
    expect(prisma.venda.aggregate).toHaveBeenLastCalledWith(expect.objectContaining({ where: {} }));
    await service.resumo(SESSAO_ADMIN, { usuario: 2 });
    expect(prisma.venda.aggregate).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { usuarioId: 2 } }),
    );
  });
});
