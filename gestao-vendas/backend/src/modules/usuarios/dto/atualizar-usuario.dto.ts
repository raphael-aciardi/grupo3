import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { DadosUsuarioDto } from './criar-usuario.dto';

/** PUT /usuarios/{id}: substitui nome, login e papel; `ativo` é opcional (sem ele, mantém). */
export class AtualizarUsuarioDto extends DadosUsuarioDto {
  @ApiPropertyOptional({ description: 'false desativa; true reativa' })
  @IsOptional()
  @IsBoolean({ message: 'Informe verdadeiro ou falso' })
  ativo?: boolean;
}

/** PUT /usuarios/{id}/senha: redefinição pelo admin (vira senha provisória). */
export class RedefinirSenhaDto {
  @ApiProperty({ minLength: 6, maxLength: 72 })
  @IsString({ message: 'A nova senha deve ter pelo menos 6 caracteres' })
  @MinLength(6, { message: 'A nova senha deve ter pelo menos 6 caracteres' })
  @MaxLength(72, { message: 'Use no máximo 72 caracteres' })
  novaSenha: string;
}
