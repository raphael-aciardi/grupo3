import { ApiProperty } from '@nestjs/swagger';

/** O que a API devolve do usuário (nunca o hash da senha). */
export class UsuarioRespostaDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Bruno Esteves Moreira' })
  nome: string;
}

export function paraUsuarioResposta(usuario: { id: number; nome: string }): UsuarioRespostaDto {
  return { id: usuario.id, nome: usuario.nome };
}
