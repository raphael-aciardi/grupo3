import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { filtroDoDono, garantirDono, garantirVisivel, podeVer } from './escopo-dados';

const vendedor = { usuarioId: 2, papel: 'VENDEDOR' } as const;
const admin = { usuarioId: 1, papel: 'ADMIN' } as const;

describe('escopo de dados', () => {
  it('vendedor sempre filtra pelos próprios dados, mesmo pedindo outro usuário', () => {
    expect(filtroDoDono(vendedor)).toEqual({ usuarioId: 2 });
    expect(filtroDoDono(vendedor, 9)).toEqual({ usuarioId: 2 });
  });

  it('admin vê todos, ou só o usuário filtrado', () => {
    expect(filtroDoDono(admin)).toEqual({});
    expect(filtroDoDono(admin, 2)).toEqual({ usuarioId: 2 });
  });

  it('vendedor só vê o que é dele; admin vê tudo', () => {
    expect(podeVer(vendedor, 2)).toBe(true);
    expect(podeVer(vendedor, 3)).toBe(false);
    expect(podeVer(admin, 3)).toBe(true);
    expect(() => garantirVisivel(vendedor, 3, 'Venda não encontrada.')).toThrow(NotFoundException);
    expect(() => garantirVisivel(admin, 3, 'Venda não encontrada.')).not.toThrow();
  });

  it('alterar: dono passa; vendedor de fora recebe 404; admin de fora recebe 403', () => {
    expect(() => garantirDono(vendedor, 2, 'x')).not.toThrow();
    expect(() => garantirDono(admin, 1, 'x')).not.toThrow();
    expect(() => garantirDono(vendedor, 3, 'x')).toThrow(NotFoundException);
    expect(() => garantirDono(admin, 3, 'x')).toThrow(ForbiddenException);
  });
});
