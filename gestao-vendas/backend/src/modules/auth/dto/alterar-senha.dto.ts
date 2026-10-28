import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class AlterarSenhaDto {
  @ApiProperty()
  @IsString({ message: 'Informe a senha atual' })
  @IsNotEmpty({ message: 'Informe a senha atual' })
  @MaxLength(200, { message: 'Senha longa demais' })
  senhaAtual: string;

  @ApiProperty({ minLength: 6, maxLength: 72 })
  @IsString({ message: 'A nova senha deve ter pelo menos 6 caracteres' })
  @MinLength(6, { message: 'A nova senha deve ter pelo menos 6 caracteres' })
  // O bcrypt considera só os primeiros 72 bytes.
  @MaxLength(72, { message: 'Use no máximo 72 caracteres' })
  novaSenha: string;
}
