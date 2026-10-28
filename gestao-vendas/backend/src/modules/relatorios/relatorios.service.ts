import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import type { FiltroResumoDto } from '../../common/dto/filtro-dono.dto';
import { conferirPeriodo } from '../../common/dto/periodo.dto';
import { filtroDoDono } from '../../common/escopo/escopo-dados';
import { paraDataBanco } from '../../common/util/datas';
import { decimalParaNumero } from '../../common/util/numeros';
import { PrismaService } from '../../prisma/prisma.service';
import type { ResumoRespostaDto } from './resumo-resposta.dto';

@Injectable()
export class RelatoriosService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Somas feitas no banco (NUMERIC exato), pelo período da data da venda, só das vendas
   * visíveis para a sessão (vendedor: as próprias; admin: todas ou as do `usuario`).
   */
  async resumo(sessao: SessaoAtual, periodo: FiltroResumoDto = {}): Promise<ResumoRespostaDto> {
    conferirPeriodo(periodo);
    const where: Prisma.VendaWhereInput = { ...filtroDoDono(sessao, periodo.usuario) };
    if (periodo.de || periodo.ate) {
      where.dataVenda = {
        ...(periodo.de ? { gte: paraDataBanco(periodo.de) } : {}),
        ...(periodo.ate ? { lte: paraDataBanco(periodo.ate) } : {}),
      };
    }

    const [vendas, comissoes] = await Promise.all([
      this.prisma.venda.aggregate({ where, _sum: { valorTotal: true }, _count: { _all: true } }),
      this.prisma.comissao.groupBy({
        by: ['status'],
        where: { venda: { is: where } },
        _sum: { valor: true },
      }),
    ]);

    const somaDo = (status: 'PENDENTE' | 'RECEBIDA') => {
      const soma = comissoes.find((c) => c.status === status)?._sum.valor;
      return soma ? decimalParaNumero(soma) : 0;
    };

    return {
      totalPendente: somaDo('PENDENTE'),
      totalRecebido: somaDo('RECEBIDA'),
      totalVendido: vendas._sum.valorTotal ? decimalParaNumero(vendas._sum.valorTotal) : 0,
      quantidadeVendas: vendas._count._all,
    };
  }
}
