import { KeyRound, LogOut } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, useLogout } from '@/application'
import { Button } from '@/presentation/components/ui/button'
import { AlterarSenhaForm } from '@/presentation/forms/AlterarSenhaForm'
import { LOGO_ICONE as LogoIcone, NOME_SISTEMA } from '@/presentation/layouts/navegacao'
import { destinoSalvo } from '@/presentation/lib/navegacao'

/**
 * Troca obrigatória da senha provisória (criada ou redefinida pelo administrador).
 * Fica fora do layout do app: enquanto a senha não muda, a API recusa todo o resto,
 * então não há menu para navegar. O único caminho alternativo é sair da conta.
 */
export function TrocarSenhaObrigatoriaPage() {
  const { usuario } = useAuth()
  const sair = useLogout()
  const navigate = useNavigate()
  const location = useLocation()

  if (!usuario) return <Navigate to="/login" replace />
  // Quem não tem senha provisória não tem o que fazer aqui; ao trocar a senha, o app é liberado.
  if (!usuario.deveTrocarSenha) return <Navigate to={destinoSalvo(location.state)} replace />

  async function encerrar() {
    await sair()
    navigate('/login', { replace: true })
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm space-y-4">
        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground">
          <LogoIcone className="size-5" aria-hidden="true" />
          {NOME_SISTEMA}
        </div>
        <section aria-labelledby="troca-titulo" className="rounded-2xl border bg-card px-6 py-8 shadow-sm sm:px-8">
          <div className="text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-warning-muted text-warning">
              <KeyRound className="size-6" aria-hidden="true" />
            </span>
            <h1 id="troca-titulo" className="mt-4 text-xl font-semibold">
              Troque sua senha
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Olá, {usuario.nome}. Sua senha é provisória: digite-a no campo “Senha atual” e escolha uma nova para
              continuar.
            </p>
          </div>
          <div className="mt-6">
            <AlterarSenhaForm />
          </div>
        </section>
        <Button type="button" variant="ghost" className="w-full" onClick={() => void encerrar()}>
          <LogOut aria-hidden="true" />
          Sair da conta
        </Button>
      </div>
    </main>
  )
}
