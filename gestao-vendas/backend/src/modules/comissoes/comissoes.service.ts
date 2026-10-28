import { Injectable, NotFoundException } from '@nestjs/common';
import type { SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import { garantirDono } from '../../common/escopo/escopo-dados';
import { paraDataBanco } from '../../common/util/datas';
import { PrismaService } from '../../prisma/prisma.service';
import { aplicarAlteracaoStatus } from './domain/status-comissao';
import type { AlterarStatusComissaoDto } from './dto/alterar-status-comissao.dto';
import { paraComissaoResposta, type ComissaoRespostaDto } from './dto/comissao-resposta.dto';

export const MENSAGEM_COMISSAO_NAO_ENCONTRADA = 'Comissão não encontrada.';

@Injectable()
export class ComissoesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * RF08: PENDENTE <-> RECEBIDA (RECEBIDA exige a data; PENDENTE apaga a data).
   * Só o dono da venda altera a comissão.
   */
  async alterarStatus(
    sessao: SessaoAtual,
    id: number,
    dto: AlterarStatusComissaoDto,
  ): Promise<ComissaoRespostaDto> {
    const existe = await this.prisma.comissao.findUnique({
      where: { id },
      select: { id: true, venda: { select: { usuarioId: true } } },
    });
    if (!existe) throw new NotFoundException({ mensagem: MENSAGEM_COMISSAO_NAO_ENCONTRADA });
    garantirDono(sessao, existe.venda.usuarioId, MENSAGEM_COMISSAO_NAO_ENCONTRADA);

    const estado = aplicarAlteracaoStatus(dto);
    const comissao = await this.prisma.comissao.update({
      where: { id },
      data: {
        status: estado.status,
        dataRecebimento: estado.dataRecebimento ? paraDataBanco(estado.dataRecebimento) : null,
      },
    });
    return paraComissaoResposta(comissao);
  }
}
