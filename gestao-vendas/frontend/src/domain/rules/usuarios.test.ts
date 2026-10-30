import { describe, expect, it } from 'vitest'
import type { Usuario } from '../entities/usuario'
import {
  FORMATO_LOGIN,
  MENSAGEM_AUTOPROTECAO,
  MENSAGEM_ULTIMO_ADMIN,
  conferirMudancaDeAcesso,
  ehAdmin,
  filtrarUsuarios,
  normalizarLogin,
  podeAlterar,
} from './usuarios'

function usuario(parcial: Partial<Usuario> & Pick<Usuario, 'id' | 'nome' | 'login'>): Usuario {
  return {
    papel: 'VENDEDOR',
    ativo: true,
    deveTrocarSenha: false,
    criadoEm: '2026-01-01T12:00:00.000Z',
    ...parcial,
  }
}

describe('login', () => {
  it('é guardado sem espaços nas pontas e em minúsculas', () => {
    expect(normalizarLogin('  Ana.Souza ')).toBe('ana.souza')
  })

  it('aceita de 3 a 40 caracteres a-z, 0-9, ponto, hífen e sublinhado', () => {
    for (const ok of ['ana', 'a.b-c_9', 'x'.repeat(40)]) expect(FORMATO_LOGIN.test(ok)).toBe(true)
    for (const ruim of ['an', 'x'.repeat(41), 'Ana', 'josé', 'com espaço', 'a@b']) {
      expect(FORMATO_LOGIN.test(ruim)).toBe(false)
    }
  })
})

describe('permissões', () => {
  it('só o ADMIN é administrador', () => {
    expect(ehAdmin({ papel: 'ADMIN' })).toBe(true)
    expect(ehAdmin({ papel: 'VENDEDOR' })).toBe(false)
    expect(ehAdmin(null)).toBe(false)
  })

  it('só o dono altera o registro (o admin apenas visualiza os dos outros)', () => {
    expect(podeAlterar({ id: 1 }, { id: 1 })).toBe(true)
    expect(podeAlterar({ id: 1 }, { id: 2 })).toBe(false)
    expect(podeAlterar(null, { id: 1 })).toBe(false)
  })
})

describe('mudança de papel e situação', () => {
  const admin = { papel: 'ADMIN', ativo: true } as const

  it('o admin não desativa nem rebaixa a si mesmo', () => {
    expect(
      conferirMudancaDeAcesso({ ehOProprio: true, antes: admin, depois: { ...admin, ativo: false }, adminsAtivos: 3 }),
    ).toEqual({ ativo: MENSAGEM_AUTOPROTECAO })
    expect(
      conferirMudancaDeAcesso({
        ehOProprio: true,
        antes: admin,
        depois: { papel: 'VENDEDOR', ativo: true },
        adminsAtivos: 3,
      }),
    ).toEqual({ papel: MENSAGEM_AUTOPROTECAO })
  })

  it('sempre sobra um administrador ativo', () => {
    expect(
      conferirMudancaDeAcesso({ ehOProprio: false, antes: admin, depois: { ...admin, ativo: false }, adminsAtivos: 1 }),
    ).toEqual({ ativo: MENSAGEM_ULTIMO_ADMIN })
    expect(
      conferirMudancaDeAcesso({
        ehOProprio: false,
        antes: admin,
        depois: { papel: 'VENDEDOR', ativo: true },
        adminsAtivos: 1,
      }),
    ).toEqual({ papel: MENSAGEM_ULTIMO_ADMIN })
  })

  it('permite quando há outro admin ativo, ou quando quem muda não era admin ativo', () => {
    expect(
      conferirMudancaDeAcesso({ ehOProprio: false, antes: admin, depois: { ...admin, ativo: false }, adminsAtivos: 2 }),
    ).toBeNull()
    expect(
      conferirMudancaDeAcesso({
        ehOProprio: false,
        antes: { papel: 'VENDEDOR', ativo: true },
        depois: { papel: 'VENDEDOR', ativo: false },
        adminsAtivos: 1,
      }),
    ).toBeNull()
    // Promover e reativar nunca são bloqueados.
    expect(
      conferirMudancaDeAcesso({
        ehOProprio: false,
        antes: { papel: 'VENDEDOR', ativo: false },
        depois: admin,
        adminsAtivos: 1,
      }),
    ).toBeNull()
  })
})

describe('filtrarUsuarios', () => {
  const lista = [
    usuario({ id: 1, nome: 'Bruno Moreira', login: 'admin', papel: 'ADMIN' }),
    usuario({ id: 2, nome: 'Ana Souza', login: 'ana' }),
    usuario({ id: 3, nome: 'Carlos Lima', login: 'carlos.lima', ativo: false }),
  ]

  it('ordena por nome', () => {
    expect(filtrarUsuarios(lista).map((u) => u.id)).toEqual([2, 1, 3])
  })

  it('busca por parte do nome ou do login, sem diferenciar maiúsculas', () => {
    expect(filtrarUsuarios(lista, { busca: 'SOUZA' }).map((u) => u.id)).toEqual([2])
    expect(filtrarUsuarios(lista, { busca: 'carlos.' }).map((u) => u.id)).toEqual([3])
  })

  it('filtra por papel e por situação', () => {
    expect(filtrarUsuarios(lista, { papel: 'ADMIN' }).map((u) => u.id)).toEqual([1])
    expect(filtrarUsuarios(lista, { ativo: false }).map((u) => u.id)).toEqual([3])
    expect(filtrarUsuarios(lista, { papel: 'VENDEDOR', ativo: true }).map((u) => u.id)).toEqual([2])
  })
})
