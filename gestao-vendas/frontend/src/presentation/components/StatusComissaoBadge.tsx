import type { StatusComissao } from '@/domain'
import { Badge } from '@/presentation/components/ui/badge'
import { formatarData, ROTULO_STATUS } from '@/presentation/lib/format'
import { cn } from '@/presentation/lib/utils'


/** Selo em pílula: verde para Recebida, laranja para Pendente. O texto sempre diz o status. */
export function StatusComissaoBadge({
  status,
  dataRecebimento,
  className,
}: {
  status: StatusComissao
  dataRecebimento?: string
  className?: string
}) {
  const recebida = status === 'RECEBIDA'
  return (
    <Badge
      variant="outline"
      data-status={status}
      className={cn(
        'px-2.5 font-semibold',
        recebida
          ? 'border-success/25 bg-success-muted text-success'
          : 'border-warning/25 bg-warning-muted text-warning',
        className,
      )}
      title={recebida ? `Recebida em ${formatarData(dataRecebimento)}` : 'Aguardando pagamento'}
    >
      {ROTULO_STATUS[status]}
    </Badge>
  )
}
