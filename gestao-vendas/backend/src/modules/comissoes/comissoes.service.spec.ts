import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { PrismaService } from '../../prisma/prisma.service';
import { SESSAO_ADMIN, SESSAO_OUTRO_VENDEDOR, SESSAO_VENDEDOR } from '../../../test/fixtures';
import { ComissoesService } from './comissoes.service';

describe('ComissoesService', () => {
  let service: ComissoesService;
  const prisma = { comissao: { findUnique: jest.fn(), update: jest.fn() } };
  const base = {
    id: 3,
    vendaId: 3,
    percentual: new Prisma.Decimal('5.00'),
    valor: new Prisma.Decimal('125.00'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo = await Test.createTestingModule({
      providers: [ComissoesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = modulo.get(ComissoesService);
    prisma.comissao.findUnique.mockResolvedValue({ id: 3, venda: { usuarioId: 1 } });
  });

  it('marca como RECEBIDA com a data', async () => {
    prisma.comissao.update.mockResolvedValue({
      ...base,
      status: 'RECEBIDA',
      dataRecebimento: new Date('2026-10-25T00:00:00Z'),
    });
    const resposta = await service.alterarStatus(SESSAO_VENDEDOR, 3, {
      status: 'RECEBIDA',
      dataRecebimento: '2026-10-25',
    });
    expect(prisma.comissao.update).toHaveBeenCalledWith({
      where: { id: 3 },
      data: { status: 'RECEBIDA', dataRecebimento: new Date('2026-10-25T00:00:00Z') },
    });
    expect(resposta).toEqual({
      id: 3,
      vendaId: 3,
      percentual: 5,
      valor: 125,
      status: 'RECEBIDA',
      dataRecebimento: '2026-10-25',
    });
  });

  it('RECEBIDA sem data é 400 no campo dataRecebimento', async () => {
    await expect(service.alterarStatus(SESSAO_VENDEDOR, 3, { status: 'RECEBIDA' })).rejects.toEqual(
      new ErroValidacao({ dataRecebimento: 'Informe a data de recebimento' }),
    );
    expect(prisma.comissao.update).not.toHaveBeenCalled();
  });

  it('PENDENTE apaga a data e o JSON não traz dataRecebimento', async () => {
    prisma.comissao.update.mockResolvedValue({
      ...base,
      status: 'PENDENTE',
      dataRecebimento: null,
    });
    const resposta = await service.alterarStatus(SESSAO_VENDEDOR, 3, { status: 'PENDENTE' });
    expect(prisma.comissao.update).toHaveBeenCalledWith({
      where: { id: 3 },
      data: { status: 'PENDENTE', dataRecebimento: null },
    });
    expect(resposta).not.toHaveProperty('dataRecebimento');
  });

  it('404 para comissão inexistente', async () => {
    prisma.comissao.findUnique.mockResolvedValue(null);
    await expect(
      service.alterarStatus(SESSAO_VENDEDOR, 9, { status: 'PENDENTE' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('comissão de outro usuário: 404 para o vendedor, 403 para o admin', async () => {
    await expect(
      service.alterarStatus(SESSAO_OUTRO_VENDEDOR, 3, { status: 'PENDENTE' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.alterarStatus(SESSAO_ADMIN, 3, { status: 'PENDENTE' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.comissao.update).not.toHaveBeenCalled();
  });
});
