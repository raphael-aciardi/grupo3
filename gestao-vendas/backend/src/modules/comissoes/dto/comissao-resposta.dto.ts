import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Comissao } from '@prisma/client';
import { paraISO } from '../../../common/util/datas';
import { decimalParaNumero } from '../../../common/util/numeros';
import { STATUS_COMISSAO, type StatusComissao } from '../domain/status-comissao';

export class ComissaoRespostaDto {
  @ApiProperty() id: number;
  @ApiProperty() vendaId: number;
  @ApiProperty({ example: 5, description: 'Cópia do percentual do produto na data da venda' })
  percentual: number;
  @ApiProperty({ example: 125 }) valor: number;
  @ApiProperty({ enum: STATUS_COMISSAO }) status: StatusComissao;
  @ApiPropertyOptional({ example: '2026-10-27', description: 'Presente só quando RECEBIDA' })
  dataRecebimento?: string;
}

export function paraComissaoResposta(comissao: Comissao): ComissaoRespostaDto {
  const resposta: ComissaoRespostaDto = {
    id: comissao.id,
    vendaId: comissao.vendaId,
    percentual: decimalParaNumero(comissao.percentual),
    valor: decimalParaNumero(comissao.valor),
    status: comissao.status,
  };
  if (comissao.status === 'RECEBIDA' && comissao.dataRecebimento) {
    resposta.dataRecebimento = paraISO(comissao.dataRecebimento);
  }
  return resposta;
}
