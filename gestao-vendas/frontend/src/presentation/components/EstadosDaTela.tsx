import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/presentation/components/ui/button'
import { Skeleton } from '@/presentation/components/ui/skeleton'

interface EstadoVazioProps {
  icone: LucideIcon
  titulo: string
  descricao: string
  acao?: ReactNode
}

export function EstadoVazio({ icone: Icone, titulo, descricao, acao }: EstadoVazioProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <Icone className="size-6 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-medium">{titulo}</h2>
        <p className="max-w-sm text-sm text-muted-foreground">{descricao}</p>
      </div>
      {acao}
    </div>
  )
}

export function EstadoErro({ mensagem, onTentarNovamente }: { mensagem: string; onTentarNovamente: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-lg border border-destructive/40 px-6 py-10 text-center"
    >
      <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />
      <p className="text-sm">{mensagem}</p>
      <Button variant="outline" onClick={onTentarNovamente}>
        <RotateCw aria-hidden="true" />
        Tentar de novo
      </Button>
    </div>
  )
}

/** Esqueleto genérico de lista enquanto os dados carregam. */
export function ListaCarregando({ linhas = 4, rotulo = 'Carregando…' }: { linhas?: number; rotulo?: string }) {
  return (
    <div role="status" aria-label={rotulo} className="space-y-3">
      {Array.from({ length: linhas }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  )
}
