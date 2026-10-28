import type { LucideIcon } from 'lucide-react'
import { Card } from '@/presentation/components/ui/card'
import { Skeleton } from '@/presentation/components/ui/skeleton'
import { formatarMoeda } from '@/presentation/lib/format'
import { cn } from '@/presentation/lib/utils'

export type CorIndicador = 'verde' | 'azul' | 'laranja' | 'roxo'

const CORES: Record<CorIndicador, { cartao: string; icone: string; valor: string }> = {
  verde: { cartao: 'border-success/20 bg-success-muted/40', icone: 'bg-success-muted text-success', valor: 'text-success' },
  azul: { cartao: 'border-info/20 bg-info-muted/50', icone: 'bg-info-muted text-info', valor: 'text-info' },
  laranja: { cartao: 'border-warning/20 bg-warning-muted/50', icone: 'bg-warning-muted text-warning', valor: 'text-warning' },
  roxo: { cartao: 'border-purple/20 bg-purple-muted/50', icone: 'bg-purple-muted text-purple', valor: 'text-purple' },
}

interface CartaoIndicadorProps {
  titulo: string
  /** undefined = carregando. */
  valor?: number
  legenda?: string
  icone: LucideIcon
  cor: CorIndicador
  className?: string
}

/** Cartão de valor do protótipo: ícone colorido, título, valor em BRL e legenda. */
export function CartaoIndicador({ titulo, valor, legenda, icone: Icone, cor, className }: CartaoIndicadorProps) {
  const estilo = CORES[cor]
  return (
    <Card className={cn('gap-0 p-4 shadow-xs', estilo.cartao, className)}>
      <div className="flex items-center gap-2.5">
        <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', estilo.icone)}>
          <Icone className="size-4" aria-hidden="true" />
        </span>
        <p className="text-sm text-muted-foreground">{titulo}</p>
      </div>
      <div className={cn('mt-2 text-2xl font-bold tracking-tight tabular-nums', estilo.valor)}>
        {valor === undefined ? (
          <Skeleton className="h-8 w-36" aria-label={`Carregando ${titulo.toLowerCase()}`} />
        ) : (
          formatarMoeda(valor)
        )}
      </div>
      {legenda ? <p className="mt-1 text-xs text-muted-foreground">{legenda}</p> : null}
    </Card>
  )
}
