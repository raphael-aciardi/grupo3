import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/application'

/** Telas que exigem sessão. Sem sessão (ou após 401), vai para o login e volta depois. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { autenticado } = useAuth()
  const location = useLocation()
  if (!autenticado) {
    return <Navigate to="/login" replace state={{ de: `${location.pathname}${location.search}` }} />
  }
  return children
}
