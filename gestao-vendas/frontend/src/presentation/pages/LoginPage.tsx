import { Info, Lock } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/application'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
import { LoginForm } from '@/presentation/forms/LoginForm'
import { LOGO_ICONE as LogoIcone } from '@/presentation/layouts/navegacao'

const ROTA_ALTERAR_SENHA = '/configuracoes/senha'

function destinoDepoisDoLogin(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'de' in state && typeof state.de === 'string') {
    return state.de.startsWith('/') && state.de !== '/login' ? state.de : '/'
  }
  return '/'
}

/**
 * Login do protótipo (quadro 1): painel azul-marinho à esquerda e cartão "Acesso ao Sistema".
 * "Alterar senha" exige saber a senha atual, então leva ao formulário depois de entrar.
 */
export function LoginPage({ dica }: { dica?: string }) {
  const { autenticado, motivoSaida } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const destino = destinoDepoisDoLogin(location.state)
  const vaiAlterarSenha = destino === ROTA_ALTERAR_SENHA

  if (autenticado) return <Navigate to={destino} replace />

  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      {/* Painel de marca */}
      <section
        aria-label="Sobre o sistema"
        className="relative flex flex-col items-center justify-center overflow-hidden bg-sidebar px-8 py-10 text-center text-white lg:py-16"
      >
        <span aria-hidden="true" className="absolute -bottom-24 -left-24 size-72 rounded-full bg-white/5 lg:size-96" />
        <span aria-hidden="true" className="absolute -top-16 -right-20 size-56 rounded-full bg-white/[0.03]" />
        <LogoIcone className="relative size-12 lg:size-16" strokeWidth={1.5} aria-hidden="true" />
        <p className="relative mt-4 text-2xl leading-tight font-semibold lg:mt-6 lg:text-3xl">
          Sistema de
          <br />
          Vendas e Comissões
        </p>
        <p className="relative mt-3 max-w-xs text-sm text-sidebar-foreground/85">
          Acompanhe suas vendas, comissões e pagamentos de forma simples e organizada.
        </p>
      </section>

      {/* Acesso */}
      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm space-y-4">
          <div className="rounded-2xl border bg-card px-6 py-8 text-center shadow-sm sm:px-8">
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-info-muted text-primary">
              <Lock className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-xl font-semibold">Acesso ao Sistema</h1>
            <p className="mt-1 text-sm text-muted-foreground">Digite sua senha para continuar.</p>

            <div className="mt-6 space-y-4">
              {motivoSaida === 'expirada' ? (
                <Alert className="text-left">
                  <Info aria-hidden="true" />
                  <AlertDescription>Sua sessão expirou. Entre novamente para continuar.</AlertDescription>
                </Alert>
              ) : null}
              {vaiAlterarSenha ? (
                <Alert className="text-left">
                  <Info aria-hidden="true" />
                  <AlertDescription>Entre com a senha atual para abrir “Alterar senha”.</AlertDescription>
                </Alert>
              ) : null}
              <LoginForm onEntrou={() => navigate(destino, { replace: true })} />
            </div>

            <Link
              to="/login"
              replace
              state={{ de: ROTA_ALTERAR_SENHA }}
              className="mt-6 inline-block rounded-sm text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              Alterar senha
            </Link>
          </div>

          {dica ? <p className="text-center text-xs text-muted-foreground">{dica}</p> : null}
        </div>
      </section>
    </main>
  )
}
