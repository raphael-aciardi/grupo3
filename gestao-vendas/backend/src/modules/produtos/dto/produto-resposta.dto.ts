import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Produto } from '@prisma/client';
import { decimalParaNumero } from '../../../common/util/numeros';
import { DonoRespostaDto, paraDonoResposta } from '../../usuarios/dto/usuario-resposta.dto';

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
  @ApiProperty({ type: DonoRespostaDto }) dono: DonoRespostaDto;
}

/** Inclui o dono nas consultas de produto (para o campo `dono` da resposta). */
export const INCLUIR_DONO = { usuario: { select: { id: true, nome: true } } } as const;

export type ProdutoComDono = Produto & { usuario: { id: number; nome: string } };

export function paraProdutoResposta(produto: ProdutoComDono): ProdutoRespostaDto {
  const resposta: ProdutoRespostaDto = {
    id: produto.id,
    nome: produto.nome,
    categoria: produto.categoria,
    fornecedor: produto.fornecedor,
    preco: decimalParaNumero(produto.preco),
    percentualComissao: decimalParaNumero(produto.percentualComissao),
    fotoUrl: produto.fotoUrl,
    ativo: produto.ativo,
    dono: paraDonoResposta(produto.usuario),
  };
  if (produto.descricao) resposta.descricao = produto.descricao;
  return resposta;
}
