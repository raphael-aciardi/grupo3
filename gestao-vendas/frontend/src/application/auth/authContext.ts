import { createContext, useContext } from 'react'
import type { Usuario } from '@/domain'

export type MotivoSaida = 'expirada' | 'logout' | null

export interface AuthContextValue {
  usuario: Usuario | null
  autenticado: boolean
  /** true enquanto o app confere, com GET /usuario, se já existe uma sessão aberta. */
  restaurando: boolean
  /** Mensagem quando não foi possível conferir a sessão (ex.: sem conexão); null caso contrário. */
  erroRestauracao: string | null
  tentarRestaurarDeNovo(): void
  /** Por que a sessão terminou (para a tela de login avisar). */
  motivoSaida: MotivoSaida
  /** Acesso com login e senha. */
  entrar(login: string, senha: string): Promise<Usuario>
  sair(): Promise<void>
  /** Chamado quando qualquer operação recebe 401. */
  sessaoExpirada(): void
  /** Chamado quando a API responde 403 TROCA_DE_SENHA_OBRIGATORIA: leva à tela de troca de senha. */
  exigirTrocaDeSenha(): void
  /** Chamado depois de trocar a senha: libera o resto do app. */
  senhaTrocada(): void
  /** Atualiza o usuário exibido (após salvar o perfil). */
  atualizarUsuario(usuario: Usuario): void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const valor = useContext(AuthContext)
  if (!valor) throw new Error('useAuth precisa estar dentro de <AuthProvider>.')
  return valor
}
