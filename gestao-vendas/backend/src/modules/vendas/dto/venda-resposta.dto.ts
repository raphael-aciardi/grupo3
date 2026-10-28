import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Comissao, Produto, Venda } from '@prisma/client';
import { paraISO } from '../../../common/util/datas';
import { decimalParaNumero } from '../../../common/util/numeros';
import {
  ComissaoRespostaDto,
  paraComissaoResposta,
} from '../../comissoes/dto/comissao-resposta.dto';

/** VendaDetalhada do front: venda + dados do produto + comissão embutida. */
export class VendaRespostaDto {
  @ApiProperty() id: number;
  @ApiProperty() produtoId: number;
  @ApiProperty({ example: '2026-10-27' }) dataVenda: string;
  @ApiProperty({ example: 1 }) quantidade: number;
  @ApiProperty({ example: 2500 }) valorUnitario: number;
  @ApiProperty({ example: 2500 }) valorTotal: number;
  @ApiPropertyOptional() observacao?: string;
  @ApiPropertyOptional({ description: 'Foto opcional da venda' }) fotoUrl?: string;
  @ApiProperty() produtoNome: string;
  @ApiProperty() produtoCategoria: string;
  @ApiProperty() produtoFornecedor: string;
  @ApiProperty({ description: 'Foto do produto (campo extra; o front usa a lista de produtos)' })
  produtoFotoUrl: string;
  @ApiProperty({ type: ComissaoRespostaDto }) comissao: ComissaoRespostaDto;
}

export type VendaCompleta = Venda & { produto: Produto; comissao: Comissao | null };

export function paraVendaResposta(venda: VendaCompleta): VendaRespostaDto {
  if (!venda.comissao) {
    // Não acontece: a venda e a comissão são criadas na mesma transação.
    throw new Error(`Venda ${venda.id} sem comissão`);
  }
  const resposta: VendaRespostaDto = {
    id: venda.id,
    produtoId: venda.produtoId,
    dataVenda: paraISO(venda.dataVenda),
    quantidade: venda.quantidade,
    valorUnitario: decimalParaNumero(venda.valorUnitario),
    valorTotal: decimalParaNumero(venda.valorTotal),
    produtoNome: venda.produto.nome,
    produtoCategoria: venda.produto.categoria,
    produtoFornecedor: venda.produto.fornecedor,
    produtoFotoUrl: venda.produto.fotoUrl,
    comissao: paraComissaoResposta(venda.comissao),
  };
  if (venda.observacao) resposta.observacao = venda.observacao;
  if (venda.fotoUrl) resposta.fotoUrl = venda.fotoUrl;
  return resposta;
}
