import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { FiltroUsuario } from '../../../common/dto/filtro-dono.dto';
import { TextoOpcional } from '../../../common/validacao/decoradores';

/** GET /produtos?busca&categoria&fornecedor&ativo&usuario */
export class FiltroProdutosDto {
  @FiltroUsuario()
  usuario?: number;

  @ApiPropertyOptional({ description: 'Busca no nome, na categoria ou no fornecedor' })
  @TextoOpcional()
  @IsOptional()
  @IsString()
  @MaxLength(120, { message: 'Use no máximo 120 caracteres' })
  busca?: string;

  @ApiPropertyOptional()
  @TextoOpcional()
  @IsOptional()
  @IsString()
  @MaxLength(60, { message: 'Use no máximo 60 caracteres' })
  categoria?: string;

  @ApiPropertyOptional()
  @TextoOpcional()
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'Use no máximo 80 caracteres' })
  fornecedor?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value === '' ? undefined : value,
  )
  @IsBoolean({ message: 'Use true ou false' })
  ativo?: boolean;
}
