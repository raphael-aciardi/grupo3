import { ErroValidacao } from '../../../common/erros/erro-validacao';
import {
  conferirMudancaDeAcesso,
  loginValido,
  MENSAGEM_AUTOPROTECAO,
  MENSAGEM_ULTIMO_ADMIN,
  normalizarLogin,
} from './regras-usuarios';

function erroDe(fn: () => void): ErroValidacao {
  try {
    fn();
  } catch (erro) {
    if (erro instanceof ErroValidacao) return erro;
    throw erro;
  }
  throw new Error('Esperava ErroValidacao');
}

describe('login', () => {
  it('normaliza para minúsculas e sem espaços nas pontas', () => {
    expect(normalizarLogin('  Ana.Souza ')).toBe('ana.souza');
  });

  it('aceita 3 a 40 caracteres de [a-z0-9._-]', () => {
    expect(loginValido('ana')).toBe(true);
    expect(loginValido('ana_souza-2.0')).toBe(true);
    expect(loginValido('an')).toBe(false);
    expect(loginValido('a'.repeat(41))).toBe(false);
    expect(loginValido('joão')).toBe(false);
    expect(loginValido('ana souza')).toBe(false);
    expect(loginValido('Ana')).toBe(false);
  });
});

describe('mudança de acesso', () => {
  const admin = { papel: 'ADMIN', ativo: true } as const;

  it('permite rebaixar um admin quando sobra outro', () => {
    expect(() =>
      conferirMudancaDeAcesso({
        ehOProprio: false,
        antes: admin,
        depois: { papel: 'VENDEDOR', ativo: true },
        adminsAtivos: 2,
      }),
    ).not.toThrow();
  });

  it('não deixa sumir o último admin ativo', () => {
    const erro = erroDe(() =>
      conferirMudancaDeAcesso({
        ehOProprio: false,
        antes: admin,
        depois: { papel: 'ADMIN', ativo: false },
        adminsAtivos: 1,
      }),
    );
    expect(erro.campos).toEqual({ ativo: MENSAGEM_ULTIMO_ADMIN });
  });

  it('o admin não desativa nem rebaixa a si mesmo', () => {
    const erro = erroDe(() =>
      conferirMudancaDeAcesso({
        ehOProprio: true,
        antes: admin,
        depois: { papel: 'VENDEDOR', ativo: true },
        adminsAtivos: 3,
      }),
    );
    expect(erro.campos).toEqual({ papel: MENSAGEM_AUTOPROTECAO });
  });

  it('mudanças em vendedores nunca são barradas', () => {
    expect(() =>
      conferirMudancaDeAcesso({
        ehOProprio: false,
        antes: { papel: 'VENDEDOR', ativo: true },
        depois: { papel: 'VENDEDOR', ativo: false },
        adminsAtivos: 1,
      }),
    ).not.toThrow();
  });
});
