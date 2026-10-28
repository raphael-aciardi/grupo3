import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Aparar } from '../../../common/validacao/decoradores';

export class AtualizarPerfilDto {
  @ApiProperty({ example: 'Bruno Esteves Moreira' })
  @Aparar()
  @IsString({ message: 'Informe seu nome (pelo menos 2 letras)' })
  @MinLength(2, { message: 'Informe seu nome (pelo menos 2 letras)' })
  @MaxLength(80, { message: 'Use no máximo 80 caracteres' })
  nome: string;
}
