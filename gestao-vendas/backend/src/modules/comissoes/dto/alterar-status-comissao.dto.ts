import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { IsDataISO, TextoOpcional } from '../../../common/validacao/decoradores';
import { STATUS_COMISSAO, type StatusComissao } from '../domain/status-comissao';

export class AlterarStatusComissaoDto {
  @ApiProperty({ enum: STATUS_COMISSAO })
  @IsIn(STATUS_COMISSAO, { message: 'Escolha Pendente ou Recebida' })
  status: StatusComissao;

  @ApiPropertyOptional({ example: '2026-10-27', description: 'Obrigatória quando RECEBIDA' })
  @TextoOpcional()
  @IsOptional()
  @IsDataISO({ message: 'Informe uma data válida' })
  dataRecebimento?: string;
}
