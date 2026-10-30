import { Bell, DatabaseBackup, Download, Info, Lock, ShieldCheck, UserRound, Users, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth, useExportarDados, usePreferencias } from '@/application'
import { ehAdmin, hojeISO, mensagemDoErro, type Preferencias } from '@/domain'
import { UsuariosPanel } from '@/presentation/components/UsuariosPanel'
import { Button } from '@/presentation/components/ui/button'
import { Card } from '@/presentation/components/ui/card'
import { Label } from '@/presentation/components/ui/label'
import { Switch } from '@/presentation/components/ui/switch'
import { AlterarSenhaForm } from '@/presentation/forms/AlterarSenhaForm'
import { PerfilForm } from '@/presentation/forms/PerfilForm'
import { baixarArquivo } from '@/presentation/lib/download'
import { cn } from '@/presentation/lib/utils'

type Secao = 'perfil' | 'senha' | 'usuarios' | 'notificacoes' | 'backup' | 'sobre'

const SECOES: Array<{ secao: Secao; rotulo: string; icone: LucideIcon; somenteAdmin?: boolean }> = [
  { secao: 'perfil', rotulo: 'Perfil', icone: UserRound },
  { secao: 'senha', rotulo: 'Alterar senha', icone: Lock },
  { secao: 'usuarios', rotulo: 'Usuários', icone: Users, somenteAdmin: true },
  { secao: 'notificacoes', rotulo: 'Notificações', icone: Bell },
  { secao: 'backup', rotulo: 'Backup', icone: DatabaseBackup },
  { secao: 'sobre', rotulo: 'Sobre o sistema', icone: Info },
]

const EQUIPE = [
  'Giovanna Takamori',
  'Raphael Aciardi Fabricio',
  'João Pedro Messias',
  'Bruno Henrique Lima Golçalves',
  'João Paulo Mazzo',
]

/** Configurações (quadro 8): menu interno à esquerda e o painel da seção escolhida. */
export function ConfiguracoesPage() {
  const { secao } = useParams()
  const { usuario } = useAuth()
  // "Usuários" só existe para o administrador: para o vendedor, a rota se comporta como inexistente.
  const secoes = SECOES.filter((s) => !s.somenteAdmin || ehAdmin(usuario))
  const atual = secoes.find((s) => s.secao === secao)
  if (!atual) return <Navigate to="/configuracoes/perfil" replace />

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[14rem_minmax(0,1fr)] md:items-start">
        <nav aria-label="Seções de configurações" className="rounded-xl border bg-card p-2 shadow-xs">
          <ul className="flex gap-1 overflow-x-auto md:flex-col">
            {secoes.map((s) => {
              const ativo = s.secao === atual.secao
              return (
                <li key={s.secao} className="shrink-0">
                  <Link
                    to={`/configuracoes/${s.secao}`}
                    aria-current={ativo ? 'page' : undefined}
                    className={cn(
                      'flex h-10 items-center gap-3 rounded-lg px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
                      'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                      ativo && 'bg-accent font-medium text-accent-foreground',
                    )}
                  >
                    <s.icone className="size-4" aria-hidden="true" />
                    {s.rotulo}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <Card className="gap-5 p-5 sm:p-6" role="region" aria-labelledby="secao-titulo">
          <h2 id="secao-titulo" className="text-lg font-semibold">
            {atual.rotulo}
          </h2>
          {atual.secao === 'perfil' ? <PerfilForm /> : null}
          {atual.secao === 'senha' ? <SecaoSenha /> : null}
          {atual.secao === 'usuarios' ? <UsuariosPanel /> : null}
          {atual.secao === 'notificacoes' ? <SecaoNotificacoes /> : null}
          {atual.secao === 'backup' ? <SecaoBackup /> : null}
          {atual.secao === 'sobre' ? <SecaoSobre /> : null}
        </Card>
      </div>
    </div>
  )
}

function SecaoSenha() {
  return (
    <>
      <AlterarSenhaForm />
      <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="text-sm">
          <p className="font-medium">Mantenha sua senha segura.</p>
          <p className="text-muted-foreground">Use uma combinação de letras, números e símbolos.</p>
        </div>
      </div>
    </>
  )
}

function SecaoNotificacoes() {
  const { preferencias, alterar } = usePreferencias()
  const opcoes: Array<{ chave: keyof Preferencias; titulo: string; descricao: string }> = [
    {
      chave: 'avisoPendentesNoInicio',
      titulo: 'Aviso de comissões pendentes',
      descricao: 'Mostra no Início quantas comissões ainda aguardam pagamento.',
    },
    {
      chave: 'comissaoNoAvisoDeVenda',
      titulo: 'Comissão no aviso de venda',
      descricao: 'Ao registrar uma venda, o aviso mostra o valor da comissão.',
    },
  ]
  return (
    <>
      <ul className="divide-y rounded-lg border">
        {opcoes.map((o) => (
          <li key={o.chave} className="flex items-center justify-between gap-4 p-4">
            <div className="space-y-0.5">
              <Label htmlFor={`pref-${o.chave}`}>{o.titulo}</Label>
              <p id={`pref-${o.chave}-desc`} className="text-sm text-muted-foreground">
                {o.descricao}
              </p>
            </div>
            <Switch
              id={`pref-${o.chave}`}
              aria-describedby={`pref-${o.chave}-desc`}
              checked={preferencias[o.chave]}
              onCheckedChange={(v) => {
                alterar({ [o.chave]: v })
                toast.success('Preferência salva.')
              }}
            />
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">As preferências ficam salvas neste navegador.</p>
    </>
  )
}

function SecaoBackup() {
  const { exportar, exportando } = useExportarDados()
  const { usuario } = useAuth()

  async function baixar() {
    try {
      const copia = await exportar()
      baixarArquivo(`backup-vendas-comissoes-${hojeISO()}.json`, JSON.stringify(copia, null, 2), 'application/json')
      toast.success('Cópia de segurança gerada.', {
        description: `${copia.produtos.length} produtos e ${copia.vendas.length} vendas.`,
      })
    } catch (erro) {
      toast.error(mensagemDoErro(erro))
    }
  }

  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted-foreground">
        Baixe uma cópia dos produtos, vendas e comissões em um arquivo JSON. Guarde o arquivo em um lugar seguro.
        {ehAdmin(usuario) ? ' Como administrador, a cópia inclui os dados de todos os usuários.' : null}
      </p>
      <Button onClick={() => void baixar()} disabled={exportando} className="w-full sm:w-auto">
        <Download aria-hidden="true" />
        {exportando ? 'Gerando cópia…' : 'Baixar cópia (JSON)'}
      </Button>
      <p className="text-xs text-muted-foreground">
        No servidor, a cópia completa é o arquivo do banco SQLite mais a pasta de fotos (uploads/).
      </p>
    </div>
  )
}

function SecaoSobre() {
  return (
    <dl className="grid gap-4 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
      <Item rotulo="Sistema">Vendas &amp; Comissões</Item>
      <Item rotulo="Versão">{__APP_VERSION__}</Item>
      <Item rotulo="Finalidade">Controle de vendas, comissões e pagamentos de um vendedor autônomo.</Item>
      <Item rotulo="Equipe">
        <ul className="space-y-0.5">
          {EQUIPE.map((nome) => (
            <li key={nome}>{nome}</li>
          ))}
        </ul>
      </Item>
      <Item rotulo="Tecnologias">React, Vite, TypeScript, shadcn/ui · API NestJS com Prisma, PostgreSQL (Neon) e Vercel Blob</Item>
    </dl>
  )
}

function Item({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd>{children}</dd>
    </>
  )
}
