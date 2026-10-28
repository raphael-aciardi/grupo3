import type { ReactNode } from 'react'
import type { Repositorios } from '@/domain'
import { RepositoriosContext } from './repositoriosContext'

export function RepositoriosProvider({ repositorios, children }: { repositorios: Repositorios; children: ReactNode }) {
  return <RepositoriosContext.Provider value={repositorios}>{children}</RepositoriosContext.Provider>
}
