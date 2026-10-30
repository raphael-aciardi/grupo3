import { describe, expect, it } from 'vitest'
import { parseDecimalBR } from '../shared/decimal'
import { criarProdutoSchema } from './produto.schema'
import {
  alterarSenhaSchema,
  editarUsuarioSchema,
  loginSchema,
  novoUsuarioSchema,
  perfilSchema,
  redefinirSenhaSchema,
} from './auth.schema'
import { vendaSchema } from './venda.schema'

function arquivo(nome: string, tipo: string, bytes: number): File {
  const f = new File(['x'], nome, { type: tipo })
  Object.defineProperty(f, 'size', { value: bytes })
  return f
}

/** Primeira mensagem de cada campo (é a que o zodResolver mostra). */
function erros(resultado: { success: boolean; error?: { issues: Array<{ path: PropertyKey[]; message: string }> } }) {
  const porCampo: Record<string, string> = {}
  for (const i of resultado.error?.issues ?? []) porCampo[i.path.join('.')] ??= i.message
  return porCampo
}

describe('parseDecimalBR', () => {
  it('entende vírgula decimal e milhar com ponto', () => {
    expect(parseDecimalBR('19,90')).toBe(19.9)
    expect(parseDecimalBR('1.234,56')).toBe(1234.56)
    expect(parseDecimalBR('R$ 10')).toBe(10)
    expect(parseDecimalBR('12.5')).toBe(12.5)
    expect(parseDecimalBR('abc')).toBeNaN()
    expect(parseDecimalBR('')).toBeNaN()
  })
})

describe('esquema de produto', () => {
  const valido = {
    nome: '  Perfume Floral  ',
    categoria: ' Perfumaria ',
    fornecedor: 'Natura',
    descricao: '',
    preco: '249,00',
    percentualComissao: '7,5',
    foto: arquivo('foto.png', 'image/png', 1024),
  }

  it('aceita dados válidos e converte os números', () => {
    const r = criarProdutoSchema({ fotoObrigatoria: true }).safeParse(valido)
    expect(r.success).toBe(true)
    expect(r.data).toMatchObject({
      nome: 'Perfume Floral',
      categoria: 'Perfumaria',
      fornecedor: 'Natura',
      descricao: undefined,
      preco: 249,
      percentualComissao: 7.5,
    })
  })

  it('exige nome, preço maior que zero e percentual entre 0 e 100', () => {
    const schema = criarProdutoSchema({ fotoObrigatoria: false })
    expect(erros(schema.safeParse({ ...valido, nome: '   ' }))).toMatchObject({ nome: 'Informe o nome do produto' })
    expect(erros(schema.safeParse({ ...valido, preco: '0' }))).toMatchObject({ preco: 'Informe um preço maior que zero' })
    expect(erros(schema.safeParse({ ...valido, preco: '' }))).toMatchObject({ preco: 'Informe o preço' })
    expect(erros(schema.safeParse({ ...valido, preco: 'dez' }))).toMatchObject({
      preco: 'Digite apenas números, ex.: 19,90',
    })
    expect(erros(schema.safeParse({ ...valido, preco: '10,999' }))).toMatchObject({
      preco: 'Use no máximo 2 casas decimais',
    })
    expect(erros(schema.safeParse({ ...valido, percentualComissao: '100,01' }))).toMatchObject({
      percentualComissao: 'O percentual deve ser no máximo 100',
    })
    expect(erros(schema.safeParse({ ...valido, percentualComissao: '-1' }))).toMatchObject({
      percentualComissao: 'O percentual não pode ser negativo',
    })
    expect(schema.safeParse({ ...valido, percentualComissao: '0' }).success).toBe(true)
    expect(schema.safeParse({ ...valido, percentualComissao: '100' }).success).toBe(true)
  })

  it('exige categoria e fornecedor', () => {
    const schema = criarProdutoSchema({ fotoObrigatoria: false })
    expect(erros(schema.safeParse({ ...valido, categoria: '  ', fornecedor: '' }))).toMatchObject({
      categoria: 'Informe a categoria',
      fornecedor: 'Informe o fornecedor',
    })
    expect(erros(schema.safeParse({ ...valido, categoria: 'x'.repeat(61) }))).toMatchObject({
      categoria: 'Use no máximo 60 caracteres',
    })
  })

  it('exige foto na criação e aceita sem foto na edição', () => {
    const semFoto = { ...valido, foto: undefined }
    expect(erros(criarProdutoSchema({ fotoObrigatoria: true }).safeParse(semFoto))).toMatchObject({
      foto: 'Escolha uma foto do produto',
    })
    expect(criarProdutoSchema({ fotoObrigatoria: false }).safeParse(semFoto).success).toBe(true)
  })

  it('aceita só JPG, PNG ou WEBP de até 4 MB', () => {
    const schema = criarProdutoSchema({ fotoObrigatoria: true })
    expect(schema.safeParse({ ...valido, foto: arquivo('a.jpg', 'image/jpeg', 4 * 1024 * 1024) }).success).toBe(true)
    expect(schema.safeParse({ ...valido, foto: arquivo('a.webp', 'image/webp', 10) }).success).toBe(true)
    expect(erros(schema.safeParse({ ...valido, foto: arquivo('a.gif', 'image/gif', 10) }))).toMatchObject({
      foto: 'Escolha uma imagem JPG, PNG ou WEBP',
    })
    expect(
      erros(schema.safeParse({ ...valido, foto: arquivo('a.png', 'image/png', 4 * 1024 * 1024 + 1) })),
    ).toMatchObject({ foto: 'A foto deve ter no máximo 4 MB' })
  })
})

describe('esquema de venda (Registrar Venda)', () => {
  const valida = {
    produtoId: '1',
    fornecedor: 'Dell',
    valorVenda: '2.500,00',
    dataVenda: '2025-04-10',
    status: 'RECEBIDA',
    observacao: '  ',
    foto: undefined,
  }

  it('aceita dados válidos e converte para os tipos do domínio', () => {
    const r = vendaSchema.safeParse(valida)
    expect(r.success).toBe(true)
    expect(r.data).toEqual({
      produtoId: 1,
      fornecedor: 'Dell',
      valorVenda: 2500,
      dataVenda: '2025-04-10',
      status: 'RECEBIDA',
      observacao: undefined,
      foto: undefined,
    })
  })

  it('exige produto, fornecedor, valor, data e status', () => {
    expect(
      erros(vendaSchema.safeParse({ ...valida, produtoId: '', fornecedor: ' ', valorVenda: '', dataVenda: '', status: '' })),
    ).toEqual({
      produtoId: 'Escolha o produto vendido',
      fornecedor: 'Escolha o fornecedor',
      valorVenda: 'Informe o valor da venda',
      dataVenda: 'Informe a data da venda',
      status: 'Escolha o status da venda',
    })
    expect(erros(vendaSchema.safeParse({ ...valida, dataVenda: '2026-13-01' }))).toMatchObject({
      dataVenda: 'Informe uma data válida',
    })
  })

  it('aceita só Pendente ou Recebida como status', () => {
    expect(vendaSchema.safeParse({ ...valida, status: 'PENDENTE' }).success).toBe(true)
    expect(erros(vendaSchema.safeParse({ ...valida, status: 'PAGA' }))).toMatchObject({
      status: 'Escolha Pendente ou Recebida',
    })
  })

  it('exige valor maior que zero com até 2 casas', () => {
    expect(erros(vendaSchema.safeParse({ ...valida, valorVenda: '0,00' }))).toMatchObject({
      valorVenda: 'Informe um valor maior que zero',
    })
    expect(erros(vendaSchema.safeParse({ ...valida, valorVenda: '1,234' }))).toMatchObject({
      valorVenda: 'Use no máximo 2 casas decimais',
    })
    expect(erros(vendaSchema.safeParse({ ...valida, valorVenda: 'mil' }))).toMatchObject({
      valorVenda: 'Digite apenas números, ex.: 19,90',
    })
  })

  it('foto opcional, mas só imagem JPG, PNG ou WEBP', () => {
    expect(vendaSchema.safeParse({ ...valida, foto: arquivo('n.webp', 'image/webp', 10) }).success).toBe(true)
    expect(erros(vendaSchema.safeParse({ ...valida, foto: arquivo('n.pdf', 'application/pdf', 10) }))).toMatchObject({
      foto: 'Escolha uma imagem JPG, PNG ou WEBP',
    })
  })

  it('limita a observação', () => {
    expect(erros(vendaSchema.safeParse({ ...valida, observacao: 'x'.repeat(501) }))).toMatchObject({
      observacao: 'Use no máximo 500 caracteres',
    })
  })
})

describe('esquemas de acesso e perfil', () => {
  it('login exige login e senha', () => {
    expect(loginSchema.safeParse({ login: 'ana', senha: 'abc' }).success).toBe(true)
    expect(erros(loginSchema.safeParse({ login: '', senha: '' }))).toEqual({
      login: 'Informe seu login',
      senha: 'Informe sua senha',
    })
    expect(erros(loginSchema.safeParse({ login: '   ', senha: 'abc' }))).toEqual({ login: 'Informe seu login' })
    // O formato do login não é conferido na entrada, para não dar pistas de como são os logins.
    expect(loginSchema.safeParse({ login: ' Ana ', senha: 'abc' }).data).toEqual({ login: 'Ana', senha: 'abc' })
  })

  it('alterar senha: confirmação igual e diferente da atual', () => {
    expect(
      erros(alterarSenhaSchema.safeParse({ senhaAtual: '123456', novaSenha: 'abcdef', confirmacao: 'abcdeg' })),
    ).toEqual({ confirmacao: 'As senhas não conferem' })
    expect(
      erros(alterarSenhaSchema.safeParse({ senhaAtual: '123456', novaSenha: '123456', confirmacao: '123456' })),
    ).toEqual({ novaSenha: 'A nova senha deve ser diferente da atual' })
    expect(erros(alterarSenhaSchema.safeParse({ senhaAtual: 'a', novaSenha: 'abc', confirmacao: 'abc' }))).toEqual({
      novaSenha: 'A nova senha deve ter pelo menos 6 caracteres',
    })
  })

  it('novo usuário: normaliza o login e confere nome, login, papel e senha provisória', () => {
    const valido = { nome: ' Ana Souza ', login: '  Ana.Souza ', papel: 'VENDEDOR', senha: '123456' }
    expect(novoUsuarioSchema.safeParse(valido).data).toEqual({
      nome: 'Ana Souza',
      login: 'ana.souza',
      papel: 'VENDEDOR',
      senha: '123456',
    })
    expect(
      erros(novoUsuarioSchema.safeParse({ nome: 'A', login: 'an', papel: 'GERENTE', senha: '123' })),
    ).toEqual({
      nome: 'Informe o nome (pelo menos 2 letras)',
      login: 'Use de 3 a 40 caracteres: letras sem acento, números, ponto, hífen ou sublinhado',
      papel: 'Escolha o papel',
      senha: 'A senha deve ter pelo menos 6 caracteres',
    })
    expect(erros(novoUsuarioSchema.safeParse({ ...valido, login: 'josé' })).login).toMatch(/sem acento/)
    expect(erros(novoUsuarioSchema.safeParse({ ...valido, login: 'com espaço' })).login).toMatch(/sem acento/)
    expect(erros(novoUsuarioSchema.safeParse({ ...valido, login: 'a'.repeat(41) })).login).toMatch(/3 a 40/)
    expect(erros(novoUsuarioSchema.safeParse({ ...valido, senha: 'x'.repeat(73) })).senha).toBe('Use no máximo 72 caracteres')
    expect(erros(novoUsuarioSchema.safeParse({ ...valido, nome: 'n'.repeat(81) })).nome).toBe('Use no máximo 80 caracteres')
  })

  it('editar usuário não pede senha', () => {
    expect(editarUsuarioSchema.safeParse({ nome: 'Ana', login: 'ANA', papel: 'ADMIN' }).data).toEqual({
      nome: 'Ana',
      login: 'ana',
      papel: 'ADMIN',
    })
  })

  it('redefinir senha: mínimo de 6 caracteres e confirmação igual', () => {
    expect(redefinirSenhaSchema.safeParse({ novaSenha: 'abcdef', confirmacao: 'abcdef' }).success).toBe(true)
    expect(erros(redefinirSenhaSchema.safeParse({ novaSenha: 'abc', confirmacao: 'abc' }))).toEqual({
      novaSenha: 'A senha deve ter pelo menos 6 caracteres',
    })
    expect(erros(redefinirSenhaSchema.safeParse({ novaSenha: 'abcdef', confirmacao: 'abcdeg' }))).toEqual({
      confirmacao: 'As senhas não conferem',
    })
  })

  it('perfil exige nome', () => {
    expect(perfilSchema.safeParse({ nome: '  Bruno  ' }).data).toEqual({ nome: 'Bruno' })
    expect(erros(perfilSchema.safeParse({ nome: 'B' }))).toEqual({ nome: 'Informe seu nome (pelo menos 2 letras)' })
  })
})
