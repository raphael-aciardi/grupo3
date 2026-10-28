import { Injectable, NotFoundException } from '@nestjs/common';
import { paraDataBanco } from '../../common/util/datas';
import { PrismaService } from '../../prisma/prisma.service';
import { aplicarAlteracaoStatus } from './domain/status-comissao';
import type { AlterarStatusComissaoDto } from './dto/alterar-status-comissao.dto';
import { paraComissaoResposta, type ComissaoRespostaDto } from './dto/comissao-resposta.dto';

@Injectable()
export class ComissoesService {
  constructor(private readonly prisma: PrismaService) {}

  /** RF08: PENDENTE <-> RECEBIDA (RECEBIDA exige a data; PENDENTE apaga a data). */
  async alterarStatus(id: number, dto: AlterarStatusComissaoDto): Promise<ComissaoRespostaDto> {
    const existe = await this.prisma.comissao.findUnique({ where: { id }, select: { id: true } });
    if (!existe) throw new NotFoundException({ mensagem: 'Comissão não encontrada.' });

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
