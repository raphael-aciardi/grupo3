import { ApiPropertyOptional } from '@nestjs/swagger';
import type { Papel } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { TextoOpcional } from '../../../common/validacao/decoradores';
import { PAPEIS } from '../domain/regras-usuarios';

/** GET /usuarios?busca&papel&ativo */
export class FiltroUsuariosDto {
  @ApiPropertyOptional({ description: 'Busca no nome ou no login' })
  @TextoOpcional()
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'Use no máximo 80 caracteres' })
  busca?: string;

  @ApiPropertyOptional({ enum: PAPEIS })
  @TextoOpcional()
  @IsOptional()
  @IsIn(PAPEIS, { message: 'Use ADMIN ou VENDEDOR' })
  papel?: Papel;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value === '' ? undefined : value,
  )
  @IsBoolean({ message: 'Use true ou false' })
  ativo?: boolean;
}
