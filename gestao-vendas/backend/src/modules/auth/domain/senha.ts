import { compare, hash } from 'bcrypt';

/** Custo do bcrypt (SDD: 10 ou mais). */
export const CUSTO_BCRYPT = 12;

export function gerarHashSenha(senha: string): Promise<string> {
  return hash(senha, CUSTO_BCRYPT);
}

export function conferirSenha(senha: string, senhaHash: string): Promise<boolean> {
  return compare(senha, senhaHash);
}
