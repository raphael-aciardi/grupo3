import { ApiProperty } from '@nestjs/swagger';
import type { Papel } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Aparar } from '../../../common/validacao/decoradores';
import {
  FORMATO_LOGIN,
  MENSAGEM_FORMATO_LOGIN,
  normalizarLogin,
  PAPEIS,
} from '../domain/regras-usuarios';

/** Login aparado e em minúsculas antes da validação (é assim que fica gravado). */
export function NormalizarLogin(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizarLogin(value) : value,
  );
}

export class DadosUsuarioDto {
  @ApiProperty({ example: 'Ana Souza' })
  @Aparar()
  @IsString({ message: 'Informe o nome (pelo menos 2 letras)' })
  @MinLength(2, { message: 'Informe o nome (pelo menos 2 letras)' })
  @MaxLength(80, { message: 'Use no máximo 80 caracteres' })
  nome: string;

  @ApiProperty({ example: 'ana', pattern: FORMATO_LOGIN.source })
  @NormalizarLogin()
  @IsString({ message: MENSAGEM_FORMATO_LOGIN })
  @Matches(FORMATO_LOGIN, { message: MENSAGEM_FORMATO_LOGIN })
  login: string;

  @ApiProperty({ enum: PAPEIS, example: 'VENDEDOR' })
  @IsIn(PAPEIS, { message: 'Escolha o papel: ADMIN ou VENDEDOR' })
  papel: Papel;
}

/** POST /usuarios: a senha é provisória (o usuário troca no primeiro acesso). */
export class CriarUsuarioDto extends DadosUsuarioDto {
  @ApiProperty({ minLength: 6, maxLength: 72 })
  @IsString({ message: 'A senha deve ter pelo menos 6 caracteres' })
  @MinLength(6, { message: 'A senha deve ter pelo menos 6 caracteres' })
  // O bcrypt considera só os primeiros 72 bytes.
  @MaxLength(72, { message: 'Use no máximo 72 caracteres' })
  senha: string;
}
