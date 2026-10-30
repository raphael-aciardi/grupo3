import type { ReactNode } from 'react'
import { useAuth } from '@/application'
import { EstadoErro } from '@/presentation/components/EstadosDaTela'
import { Skeleton } from '@/presentation/components/ui/skeleton'

/**
 * Ao abrir o app, espera a resposta de GET /usuario antes de decidir entre o login e as telas:
 * evita piscar a tela de login para quem já tem sessão. Se o servidor não responder,
 * mostra o erro com "Tentar de novo" em vez de mandar a pessoa entrar de novo sem motivo.
 */
export function AguardarSessao({ children }: { children: ReactNode }) {
  const { restaurando, erroRestauracao, tentarRestaurarDeNovo } = useAuth()

  if (restaurando) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4">
        <div role="status" aria-label="Verificando sua sessão" className="w-full max-w-sm space-y-3">
          <Skeleton className="mx-auto h-8 w-40" />
          <Skeleton className="h-40 w-full" />
        </div>
      </main>
    )
  }
  if (erroRestauracao) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4">
        <div className="w-full max-w-sm">
          <EstadoErro mensagem={erroRestauracao} onTentarNovamente={tentarRestaurarDeNovo} />
        </div>
      </main>
    )
  }
  return children
}
