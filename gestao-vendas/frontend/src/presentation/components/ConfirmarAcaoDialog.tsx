import { AlertCircle, Loader2, X } from 'lucide-react'
import { useState, type MouseEvent, type ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/presentation/components/ui/alert-dialog'
import { cn } from '@/presentation/lib/utils'

interface ConfirmarAcaoDialogProps {
  aberto: boolean
  onAbertoChange: (aberto: boolean) => void
  titulo: string
  descricao: ReactNode
  textoConfirmar: string
  destrutivo?: boolean
  /** Ao terminar sem erro, o diálogo fecha. Erros ficam a cargo de quem chamou (toast). */
  onConfirmar: () => Promise<void>
}

/**
 * Confirmação do protótipo (quadro 9): ícone de alerta laranja, título e texto centralizados,
 * "Cancelar" (contorno) e a ação (vermelha quando destrutiva). Esc e o X fecham; o foco fica preso.
 */
export function ConfirmarAcaoDialog({
  aberto,
  onAbertoChange,
  titulo,
  descricao,
  textoConfirmar,
  destrutivo = false,
  onConfirmar,
}: ConfirmarAcaoDialogProps) {
  const [executando, setExecutando] = useState(false)

  async function confirmar(evento: MouseEvent) {
    evento.preventDefault() // mantém aberto até terminar
    setExecutando(true)
    try {
      await onConfirmar()
      onAbertoChange(false)
    } catch {
      // quem chamou já mostrou o erro; o diálogo continua aberto para tentar de novo
    } finally {
      setExecutando(false)
    }
  }

  return (
    <AlertDialog open={aberto} onOpenChange={(v) => !executando && onAbertoChange(v)}>
      <AlertDialogContent className="gap-0 p-6 text-center sm:max-w-md">
        <AlertDialogCancel
          variant="ghost"
          size="icon-sm"
          disabled={executando}
          aria-label="Fechar"
          className="absolute top-3 right-3 text-muted-foreground"
        >
          <X aria-hidden="true" />
        </AlertDialogCancel>
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-warning-muted">
          <span className="flex size-9 items-center justify-center rounded-full bg-chart-3 text-white">
            <AlertCircle className="size-5" aria-hidden="true" />
          </span>
        </span>
        <AlertDialogTitle className="mt-4 text-lg font-semibold">{titulo}</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {descricao}
        </AlertDialogDescription>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <AlertDialogCancel disabled={executando} className="w-full">
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            variant={destrutivo ? 'destructive' : 'default'}
            disabled={executando}
            onClick={confirmar}
            className={cn('w-full')}
          >
            {executando ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {textoConfirmar}
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
