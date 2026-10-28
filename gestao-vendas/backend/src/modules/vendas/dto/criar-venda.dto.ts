import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CasasDecimais, IsDataISO, TextoOpcional } from '../../../common/validacao/decoradores';
import { STATUS_COMISSAO, type StatusComissao } from '../../comissoes/domain/status-comissao';

/** Corpo JSON (ou parte "venda" do multipart) de POST /vendas. */
export class CriarVendaDto {
  @ApiProperty({ example: 1 })
  @IsInt({ message: 'Escolha o produto vendido' })
  @Min(1, { message: 'Escolha o produto vendido' })
  produtoId: number;

  @ApiProperty({ example: '2026-10-27', description: 'AAAA-MM-DD' })
  @IsString({ message: 'Informe a data da venda' })
  @IsNotEmpty({ message: 'Informe a data da venda' })
  @IsDataISO({ message: 'Informe uma data válida' })
  dataVenda: string;

  @ApiProperty({ example: 1, description: 'O formulário atual sempre envia 1' })
  @IsInt({ message: 'Informe a quantidade (número inteiro)' })
  @Min(1, { message: 'Informe uma quantidade maior que zero' })
  @Max(1_000_000, { message: 'Informe uma quantidade menor' })
  quantidade: number;

  @ApiProperty({ example: 2500, description: 'Com quantidade 1, é o valor da venda' })
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'Informe o valor da venda' })
  @IsPositive({ message: 'Informe um valor maior que zero' })
  @Max(9_999_999_999.99, { message: 'Informe um valor menor' })
  @CasasDecimais(2)
  valorUnitario: number;

  @ApiPropertyOptional({
    description: 'Aceito por compatibilidade com o front, mas não é gravado (saiu do modelo)',
  })
  @TextoOpcional()
  @IsOptional()
  @IsString({ message: 'O comprador deve ser um texto' })
  @MaxLength(120, { message: 'Use no máximo 120 caracteres' })
  comprador?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @TextoOpcional()
  @IsOptional()
  @IsString({ message: 'A observação deve ser um texto' })
  @MaxLength(500, { message: 'Use no máximo 500 caracteres' })
  observacao?: string;

  @ApiPropertyOptional({
    enum: STATUS_COMISSAO,
    description: 'Status inicial da comissão (padrão PENDENTE). Só vale na criação.',
  })
  @IsOptional()
  @IsIn(STATUS_COMISSAO, { message: 'Escolha Pendente ou Recebida' })
  statusComissao?: StatusComissao;
}

/**
 * PUT /vendas/{id}: mesmos campos. `statusComissao` é ignorado na edição
 * (a mudança de status vai pelo PATCH /comissoes/{id}).
 */
export class AtualizarVendaDto extends CriarVendaDto {}
