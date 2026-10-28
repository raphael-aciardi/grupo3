import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'minha-senha' })
  @IsString({ message: 'Informe sua senha' })
  @IsNotEmpty({ message: 'Informe sua senha' })
  @MaxLength(200, { message: 'Senha longa demais' })
  senha: string;
}
