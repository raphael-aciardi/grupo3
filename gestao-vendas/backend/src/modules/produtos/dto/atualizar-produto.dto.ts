import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CriarProdutoDto } from './criar-produto.dto';

/** PUT substitui os dados do produto (a foto é opcional: sem ela, mantém a atual). */
export class AtualizarProdutoDto extends CriarProdutoDto {
  @ApiPropertyOptional({ description: 'Permite reativar um produto desativado' })
  @IsOptional()
  @IsBoolean({ message: 'Informe verdadeiro ou falso' })
  ativo?: boolean;
}
