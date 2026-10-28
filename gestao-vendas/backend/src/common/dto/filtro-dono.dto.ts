import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { PeriodoDto } from './periodo.dto';

/**
 * ?usuario=<id>: só o ADMIN usa (filtra os dados de um usuário). Para o vendedor é
 * ignorado: o escopo dele é sempre os próprios dados (ver common/escopo).
 */
export function FiltroUsuario(): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({ description: 'Id do dono (só para o administrador)' }),
    IsOptional(),
    Type(() => Number),
    IsInt({ message: 'Usuário inválido' }),
    Min(1, { message: 'Usuário inválido' }),
    Max(2_147_483_647, { message: 'Usuário inválido' }),
  );
}

/** GET /resumo?de&ate&usuario */
export class FiltroResumoDto extends PeriodoDto {
  @FiltroUsuario()
  usuario?: number;
}
