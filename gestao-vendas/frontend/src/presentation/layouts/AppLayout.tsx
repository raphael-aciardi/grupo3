import { ChevronDown, Ellipsis, KeyRound, LogOut, Menu, UserRound } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, useLogout } from '@/application'
import { ROTULO_PAPEL } from '@/domain'
import { Button } from '@/presentation/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/presentation/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/presentation/components/ui/sheet'
import { cn } from '@/presentation/lib/utils'
import {
  LOGO_ICONE as LogoIcone,
  NAVEGACAO,
  NAVEGACAO_INFERIOR,
  NAVEGACAO_MAIS,
  NOME_SISTEMA,
  type ItemNavegacao,
} from './navegacao'

/**
 * Layout do protótipo.
 * Desktop (lg+): barra lateral azul-marinho fixa + barra superior branca com o menu do usuário.
 * Celular/tablet: cabeçalho azul-marinho com menu hambúrguer (abre a navegação completa)
 * e barra inferior com Início, Produtos, Vendas, Comissões e Mais.
 */
export function AppLayout() {
  const { usuario } = useAuth()
  const sair = useLogout()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const navMenuRef = useRef<HTMLElement>(null)

  async function encerrar() {
    setMenuAberto(false)
    await sair()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Pular para o conteúdo
      </a>

      {/* Barra lateral (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <Link
          to="/"
          className="flex h-16 items-center gap-2.5 px-5 text-sm font-semibold text-white focus-visible:ring-[3px] focus-visible:ring-white/60 focus-visible:outline-none focus-visible:ring-inset"
        >
          <LogoIcone className="size-6" aria-hidden="true" />
          {NOME_SISTEMA}
        </Link>
        <nav aria-label="Navegação principal" className="flex-1 overflow-y-auto px-3 py-2">
          <ListaNavegacao itens={NAVEGACAO} caminho={pathname} />
        </nav>
      </aside>

      <div className="flex min-h-dvh flex-col lg:pl-60">
        {/* Barra superior (desktop) */}
        <header className="sticky top-0 z-30 hidden h-16 items-center justify-between border-b bg-card px-8 lg:flex">
          <p className="text-sm font-semibold">{NOME_SISTEMA}</p>
          <MenuUsuario nome={usuario?.nome} papel={usuario ? ROTULO_PAPEL[usuario.papel] : undefined} onSair={() => void encerrar()} />
        </header>

        {/* Cabeçalho (celular/tablet) */}
        <header className="sticky top-0 z-30 grid h-14 grid-cols-[2.5rem_1fr_2.5rem] items-center bg-sidebar px-2 text-sidebar-foreground lg:hidden">
          <Link
            to="/"
            aria-label={`${NOME_SISTEMA}: ir para o Início`}
            className="flex size-10 items-center justify-center rounded-md text-white focus-visible:ring-[3px] focus-visible:ring-white/60 focus-visible:outline-none"
          >
            <LogoIcone className="size-6" aria-hidden="true" />
          </Link>
          <p className="text-center text-sm font-semibold text-white">{NOME_SISTEMA}</p>
          <Button
            variant="ghost"
            size="icon"
            className="size-10 text-white hover:bg-sidebar-accent hover:text-white focus-visible:ring-white/60"
            aria-label="Abrir menu"
            aria-expanded={menuAberto}
            onClick={() => setMenuAberto(true)}
          >
            <Menu className="size-6" aria-hidden="true" />
          </Button>
        </header>

        <main id="conteudo" tabIndex={-1} className="flex-1 px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Barra inferior (celular/tablet) */}
      <nav
        aria-label="Atalhos"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {NAVEGACAO_INFERIOR.map((item) => (
            <li key={item.para}>
              <ItemInferior item={item} ativo={item.ativoEm(pathname)} />
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setMenuAberto(true)}
              aria-expanded={menuAberto}
              className={cn(
                'flex h-16 w-full flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset',
                NAVEGACAO_MAIS.some((i) => i.ativoEm(pathname)) && 'text-primary',
              )}
            >
              <Ellipsis className="size-5" aria-hidden="true" />
              Mais
            </button>
          </li>
        </ul>
      </nav>

      {/* Navegação completa (hambúrguer e "Mais") */}
      <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
        <SheetContent
          side="right"
          className="w-72 gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground [&>button]:text-white"
          onOpenAutoFocus={(evento) => {
            // Foco no item da tela atual (ou no primeiro), nunca em "Sair".
            evento.preventDefault()
            const alvo =
              navMenuRef.current?.querySelector<HTMLElement>('[aria-current="page"]') ??
              navMenuRef.current?.querySelector<HTMLElement>('a')
            alvo?.focus()
          }}
        >
          <SheetHeader className="border-b border-sidebar-border px-5 py-4">
            <SheetTitle className="flex items-center gap-2 text-white">
              <LogoIcone className="size-5" aria-hidden="true" />
              {NOME_SISTEMA}
            </SheetTitle>
            <SheetDescription className="text-sidebar-foreground/80">
              {usuario?.nome ? `Conectado como ${usuario.nome} (${ROTULO_PAPEL[usuario.papel]})` : 'Menu'}
            </SheetDescription>
          </SheetHeader>
          <nav ref={navMenuRef} aria-label="Menu completo" className="flex-1 overflow-y-auto px-3 py-3">
            <ListaNavegacao itens={NAVEGACAO} caminho={pathname} onNavegar={() => setMenuAberto(false)} />
          </nav>
          <div className="border-t border-sidebar-border p-3">
            <button
              type="button"
              onClick={() => void encerrar()}
              className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-sidebar-accent focus-visible:ring-[3px] focus-visible:ring-white/60 focus-visible:outline-none"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sair
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function ListaNavegacao({
  itens,
  caminho,
  onNavegar,
}: {
  itens: ItemNavegacao[]
  caminho: string
  onNavegar?: () => void
}) {
  return (
    <ul className="space-y-1">
      {itens.map((item) => {
        const ativo = item.ativoEm(caminho)
        return (
          <li key={item.para}>
            <Link
              to={item.para}
              onClick={onNavegar}
              aria-current={ativo ? 'page' : undefined}
              className={cn(
                'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/90 transition-colors hover:bg-sidebar-accent/60 hover:text-white',
                'focus-visible:ring-[3px] focus-visible:ring-white/60 focus-visible:outline-none',
                ativo && 'bg-sidebar-accent text-white',
              )}
            >
              <item.icone className="size-4" aria-hidden="true" />
              {item.rotulo}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function ItemInferior({ item, ativo }: { item: ItemNavegacao; ativo: boolean }) {
  return (
    <Link
      to={item.para}
      aria-current={ativo ? 'page' : undefined}
      className={cn(
        'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground',
        'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset',
        ativo && 'text-primary',
      )}
    >
      <item.icone className="size-5" aria-hidden="true" />
      {item.rotulo}
    </Link>
  )
}

function MenuUsuario({ nome, papel, onSair }: { nome?: string; papel?: string; onSair: () => void }) {
  const navigate = useNavigate()
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2 px-2" aria-label={`Menu do usuário${nome ? ` ${nome}` : ''}`}>
          <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <UserRound className="size-4" aria-hidden="true" />
          </span>
          <span className="max-w-40 truncate text-sm">{nome ?? 'Usuário'}</span>
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">
          {nome ?? 'Usuário'}
          {papel ? <span className="block text-xs font-normal text-muted-foreground">{papel}</span> : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/configuracoes/perfil')}>
          <UserRound aria-hidden="true" />
          Perfil
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/configuracoes/senha')}>
          <KeyRound aria-hidden="true" />
          Alterar senha
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSair}>
          <LogOut aria-hidden="true" />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
