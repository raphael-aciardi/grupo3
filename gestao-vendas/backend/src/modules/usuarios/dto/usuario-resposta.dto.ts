import { ApiProperty } from '@nestjs/swagger';
import type { Papel, Usuario } from '@prisma/client';
import { PAPEIS } from '../domain/regras-usuarios';

/** O que a API devolve do usuário (nunca o hash da senha nem os dados do bloqueio). */
export class UsuarioRespostaDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Bruno Esteves Moreira' })
  nome: string;

  @ApiProperty({ example: 'admin' })
  login: string;

  @ApiProperty({ enum: PAPEIS, example: 'ADMIN' })
  papel: Papel;

  @ApiProperty({ example: true })
  ativo: boolean;

  @ApiProperty({ example: false, description: 'Senha provisória: precisa trocar para continuar' })
  deveTrocarSenha: boolean;

  @ApiProperty({ example: '2026-10-27T12:00:00.000Z' })
  criadoEm: string;
}

/** Dono de um produto ou venda, como aparece nas respostas. */
export class DonoRespostaDto {
  @ApiProperty({ example: 2 })
  id: number;

  @ApiProperty({ example: 'Ana Souza' })
  nome: string;
}

export function paraUsuarioResposta(usuario: Usuario): UsuarioRespostaDto {
  return {
    id: usuario.id,
    nome: usuario.nome,
    login: usuario.login,
    papel: usuario.papel,
    ativo: usuario.ativo,
    deveTrocarSenha: usuario.deveTrocarSenha,
    criadoEm: usuario.criadoEm.toISOString(),
  };
}

export function paraDonoResposta(usuario: { id: number; nome: string }): DonoRespostaDto {
  return { id: usuario.id, nome: usuario.nome };
}
