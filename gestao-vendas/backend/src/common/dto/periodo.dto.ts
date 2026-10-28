import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { ErroValidacao } from '../erros/erro-validacao';
import { IsDataISO, TextoOpcional } from '../validacao/decoradores';

/** Período pela data da venda (inclusive nas duas pontas): ?de=AAAA-MM-DD&ate=AAAA-MM-DD */
export class PeriodoDto {
  @ApiPropertyOptional({ example: '2026-10-01' })
  @TextoOpcional()
  @IsOptional()
  @IsDataISO({ message: 'Informe uma data inicial válida' })
  de?: string;

  @ApiPropertyOptional({ example: '2026-10-31' })
  @TextoOpcional()
  @IsOptional()
  @IsDataISO({ message: 'Informe uma data final válida' })
  ate?: string;
}

export const MENSAGEM_PERIODO_INVERTIDO = 'A data inicial deve ser anterior ou igual à data final';

/** Mesma regra do front: "de" não pode ser depois de "ate". */
export function conferirPeriodo(periodo: { de?: string; ate?: string }): void {
  if (periodo.de && periodo.ate && periodo.de > periodo.ate) {
    throw new ErroValidacao({ ate: MENSAGEM_PERIODO_INVERTIDO });
  }
}
