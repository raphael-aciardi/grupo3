import { z } from 'zod'
import { PAPEIS } from '../entities/usuario'
import { FORMATO_LOGIN, MENSAGEM_FORMATO_LOGIN, normalizarLogin } from '../rules/usuarios'

/** Acesso com login e senha. O formato do login não é conferido aqui, para não dar pistas. */
export const loginSchema = z.object({
  login: z.string().trim().min(1, 'Informe seu login'),
  senha: z.string().min(1, 'Informe sua senha'),
})

export type LoginDados = z.infer<typeof loginSchema>

export const alterarSenhaSchema = z
  .object({
    senhaAtual: z.string().min(1, 'Informe a senha atual'),
    novaSenha: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres'),
    confirmacao: z.string().min(1, 'Repita a nova senha'),
  })
  .refine((d) => d.novaSenha === d.confirmacao, {
    path: ['confirmacao'],
    message: 'As senhas não conferem',
  })
  .refine((d) => d.novaSenha !== d.senhaAtual, {
    path: ['novaSenha'],
    message: 'A nova senha deve ser diferente da atual',
  })

export type AlterarSenhaDados = z.infer<typeof alterarSenhaSchema>

const campoNome = z.string().trim().min(2, 'Informe o nome (pelo menos 2 letras)').max(80, 'Use no máximo 80 caracteres')

export const perfilSchema = z.object({
  nome: z.string().trim().min(2, 'Informe seu nome (pelo menos 2 letras)').max(80, 'Use no máximo 80 caracteres'),
})

export type PerfilDados = z.infer<typeof perfilSchema>

/** Senha definida pelo admin (provisória): de 6 a 72 caracteres, como no back-end (limite do bcrypt). */
const campoSenhaProvisoria = z
  .string()
  .min(6, 'A senha deve ter pelo menos 6 caracteres')
  .max(72, 'Use no máximo 72 caracteres')

const camposUsuario = {
  nome: campoNome,
  login: z.string().transform(normalizarLogin).pipe(z.string().regex(FORMATO_LOGIN, MENSAGEM_FORMATO_LOGIN)),
  papel: z.enum(PAPEIS, { error: 'Escolha o papel' }),
}

/** Cadastro de usuário pelo admin. */
export const novoUsuarioSchema = z.object({ ...camposUsuario, senha: campoSenhaProvisoria })
export type NovoUsuarioForm = z.input<typeof novoUsuarioSchema>
export type NovoUsuarioDados = z.output<typeof novoUsuarioSchema>

/** Edição de usuário pelo admin (a senha muda em "Redefinir senha"). */
export const editarUsuarioSchema = z.object(camposUsuario)
export type EditarUsuarioForm = z.input<typeof editarUsuarioSchema>
export type EditarUsuarioDados = z.output<typeof editarUsuarioSchema>

export const redefinirSenhaSchema = z
  .object({
    novaSenha: campoSenhaProvisoria,
    confirmacao: z.string().min(1, 'Repita a senha'),
  })
  .refine((d) => d.novaSenha === d.confirmacao, {
    path: ['confirmacao'],
    message: 'As senhas não conferem',
  })

export type RedefinirSenhaDados = z.infer<typeof redefinirSenhaSchema>
