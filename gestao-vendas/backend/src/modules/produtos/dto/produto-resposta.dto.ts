import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Produto } from '@prisma/client';
import { decimalParaNumero } from '../../../common/util/numeros';

export class ProdutoRespostaDto {
  @ApiProperty() id: number;
  @ApiProperty() nome: string;
  @ApiPropertyOptional() descricao?: string;
  @ApiProperty() categoria: string;
  @ApiProperty() fornecedor: string;
  @ApiProperty({ example: 2500 }) preco: number;
  @ApiProperty({ example: 5 }) percentualComissao: number;
  @ApiProperty() fotoUrl: string;
  @ApiProperty() ativo: boolean;
}

export function paraProdutoResposta(produto: Produto): ProdutoRespostaDto {
  const resposta: ProdutoRespostaDto = {
    id: produto.id,
    nome: produto.nome,
    categoria: produto.categoria,
    fornecedor: produto.fornecedor,
    preco: decimalParaNumero(produto.preco),
    percentualComissao: decimalParaNumero(produto.percentualComissao),
    fotoUrl: produto.fotoUrl,
    ativo: produto.ativo,
  };
  if (produto.descricao) resposta.descricao = produto.descricao;
  return resposta;
}
