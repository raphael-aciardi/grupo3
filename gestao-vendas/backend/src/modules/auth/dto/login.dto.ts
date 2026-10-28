import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Aparar } from '../../../common/validacao/decoradores';

export class LoginDto {
  @ApiProperty({ example: 'admin' })
  @Aparar()
  @IsString({ message: 'Informe seu login' })
  @IsNotEmpty({ message: 'Informe seu login' })
  @MaxLength(40, { message: 'Login longo demais' })
  login: string;

  @ApiProperty({ example: 'minha-senha' })
  @IsString({ message: 'Informe sua senha' })
  @IsNotEmpty({ message: 'Informe sua senha' })
  @MaxLength(200, { message: 'Senha longa demais' })
  senha: string;
}
