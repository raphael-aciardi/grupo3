import { z } from 'zod'

/** Acesso só por senha (usuário único). */
export const loginSchema = z.object({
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

export const perfilSchema = z.object({
  nome: z.string().trim().min(2, 'Informe seu nome (pelo menos 2 letras)').max(80, 'Use no máximo 80 caracteres'),
})

export type PerfilDados = z.infer<typeof perfilSchema>
