import { createContext, useContext } from 'react'
import type { Usuario } from '@/domain'

export type MotivoSaida = 'expirada' | 'logout' | null

export interface AuthContextValue {
  usuario: Usuario | null
  autenticado: boolean
  /** Por que a sessão terminou (para a tela de login avisar). */
  motivoSaida: MotivoSaida
  /** Acesso só com senha. */
  entrar(senha: string): Promise<Usuario>
  sair(): Promise<void>
  /** Chamado quando qualquer operação recebe 401. */
  sessaoExpirada(): void
  /** Atualiza o usuário exibido (após salvar o perfil). */
  atualizarUsuario(usuario: Usuario): void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const valor = useContext(AuthContext)
  if (!valor) throw new Error('useAuth precisa estar dentro de <AuthProvider>.')
  return valor
}
