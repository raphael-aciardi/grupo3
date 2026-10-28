import { ApiProperty } from '@nestjs/swagger';

/** Totais do período (Início e Comissões). Comissões previstas = pendente + recebido. */
export class ResumoRespostaDto {
  @ApiProperty({ example: 150 }) totalPendente: number;
  @ApiProperty({ example: 125 }) totalRecebido: number;
  @ApiProperty({ example: 5500 }) totalVendido: number;
  @ApiProperty({ example: 3 }) quantidadeVendas: number;
}
