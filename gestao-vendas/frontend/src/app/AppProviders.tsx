import type { ReactNode } from 'react'
import { AuthProvider, RepositoriosProvider } from '@/application'
import type { Repositorios } from '@/domain'
import { Toaster } from '@/presentation/components/ui/sonner'

/** Injeta as implementações das portas e os provedores globais. */
export function AppProviders({ repositorios, children }: { repositorios: Repositorios; children: ReactNode }) {
  return (
    <RepositoriosProvider repositorios={repositorios}>
      <AuthProvider>
        {children}
        {/* richColors com tema claro = sucesso em verde claro; no celular sobe acima da barra inferior */}
        <Toaster position="bottom-right" richColors mobileOffset={{ bottom: 88 }} />
      </AuthProvider>
    </RepositoriosProvider>
  )
}
