import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { FiltroResumoDto } from '../../../common/dto/filtro-dono.dto';
import { TextoOpcional } from '../../../common/validacao/decoradores';
import { STATUS_COMISSAO, type StatusComissao } from '../../comissoes/domain/status-comissao';

/** GET /vendas?de&ate&usuario&produto&fornecedor&status */
export class FiltroVendasDto extends FiltroResumoDto {
  @ApiPropertyOptional({ description: 'Id do produto' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Produto inválido' })
  @Min(1, { message: 'Produto inválido' })
  produto?: number;

  @ApiPropertyOptional({ description: 'Fornecedor (sem diferenciar maiúsculas nem acentos)' })
  @TextoOpcional()
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'Use no máximo 80 caracteres' })
  fornecedor?: string;

  @ApiPropertyOptional({ enum: STATUS_COMISSAO })
  @TextoOpcional()
  @IsOptional()
  @IsIn(STATUS_COMISSAO, { message: 'Escolha Pendente ou Recebida' })
  status?: StatusComissao;
}
