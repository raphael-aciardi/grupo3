import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Aparar, CasasDecimais, TextoOpcional } from '../../../common/validacao/decoradores';

/** Parte "produto" (JSON) do multipart. Mensagens iguais às do formulário do front. */
export class CriarProdutoDto {
  @ApiProperty({ example: 'Notebook Dell Inspiron', maxLength: 120 })
  @Aparar()
  @IsString({ message: 'Informe o nome do produto' })
  @IsNotEmpty({ message: 'Informe o nome do produto' })
  @MaxLength(120, { message: 'Use no máximo 120 caracteres' })
  nome: string;

  @ApiProperty({ example: 'Informática', maxLength: 60 })
  @Aparar()
  @IsString({ message: 'Informe a categoria' })
  @IsNotEmpty({ message: 'Informe a categoria' })
  @MaxLength(60, { message: 'Use no máximo 60 caracteres' })
  categoria: string;

  @ApiProperty({ example: 'Dell', maxLength: 80 })
  @Aparar()
  @IsString({ message: 'Informe o fornecedor' })
  @IsNotEmpty({ message: 'Informe o fornecedor' })
  @MaxLength(80, { message: 'Use no máximo 80 caracteres' })
  fornecedor: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @TextoOpcional()
  @IsOptional()
  @IsString({ message: 'A descrição deve ser um texto' })
  @MaxLength(500, { message: 'Use no máximo 500 caracteres' })
  descricao?: string;

  @ApiProperty({ example: 2500, description: 'Preço em reais (> 0, até 2 casas)' })
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'Informe o preço' })
  @IsPositive({ message: 'Informe um preço maior que zero' })
  @Max(9_999_999_999.99, { message: 'Informe um preço menor' })
  @CasasDecimais(2)
  preco: number;

  @ApiProperty({ example: 5, description: 'Percentual de comissão (0 a 100, até 2 casas)' })
  @IsNumber(
    { allowNaN: false, allowInfinity: false },
    { message: 'Informe o percentual de comissão' },
  )
  @Min(0, { message: 'O percentual não pode ser negativo' })
  @Max(100, { message: 'O percentual deve ser no máximo 100' })
  @CasasDecimais(2)
  percentualComissao: number;
}
