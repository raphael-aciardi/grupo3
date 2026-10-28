import { createContext, useContext } from 'react'
import type { Repositorios } from '@/domain'

export const RepositoriosContext = createContext<Repositorios | null>(null)

/** Implementações das portas injetadas pela camada app (HTTP ou mock). */
export function useRepositorios(): Repositorios {
  const repos = useContext(RepositoriosContext)
  if (!repos) throw new Error('useRepositorios precisa estar dentro de <RepositoriosProvider>.')
  return repos
}
