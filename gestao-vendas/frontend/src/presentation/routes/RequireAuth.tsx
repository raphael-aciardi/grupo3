import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/application'
import { ROTA_LOGIN, ROTA_TROCAR_SENHA } from '@/presentation/lib/navegacao'

/**
 * Telas que exigem sessão. Sem sessão (ou após 401), vai para o login e volta depois.
 * Com senha provisória, vai para a troca de senha: nenhuma outra tela abre antes dela.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  const location = useLocation()
  const de = `${location.pathname}${location.search}`
  if (!usuario) return <Navigate to={ROTA_LOGIN} replace state={{ de }} />
  if (usuario.deveTrocarSenha) return <Navigate to={ROTA_TROCAR_SENHA} replace state={{ de }} />
  return children
}
