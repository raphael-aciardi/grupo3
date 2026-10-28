import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { Usuario } from '@/domain'
import { useRepositorios } from '../di/repositoriosContext'
import { AuthContext, type AuthContextValue, type MotivoSaida } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { auth } = useRepositorios()
  const [usuario, setUsuario] = useState<Usuario | null>(() => auth.usuarioDaSessao())
  const [motivoSaida, setMotivoSaida] = useState<MotivoSaida>(null)

  const entrar = useCallback(
    async (senha: string) => {
      const u = await auth.login(senha)
      setUsuario(u)
      setMotivoSaida(null)
      return u
    },
    [auth],
  )

  const sair = useCallback(async () => {
    try {
      await auth.logout()
    } finally {
      auth.esquecerSessao()
      setUsuario(null)
      setMotivoSaida('logout')
    }
  }, [auth])

  const sessaoExpirada = useCallback(() => {
    auth.esquecerSessao()
    setUsuario(null)
    setMotivoSaida('expirada')
  }, [auth])

  const valor = useMemo<AuthContextValue>(
    () => ({
      usuario,
      autenticado: usuario !== null,
      motivoSaida,
      entrar,
      sair,
      sessaoExpirada,
      atualizarUsuario: setUsuario,
    }),
    [usuario, motivoSaida, entrar, sair, sessaoExpirada],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
