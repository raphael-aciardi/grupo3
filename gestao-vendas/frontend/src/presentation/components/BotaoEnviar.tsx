import { Loader2 } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { Button } from '@/presentation/components/ui/button'

interface BotaoEnviarProps extends Omit<ComponentProps<typeof Button>, 'type'> {
  enviando: boolean
  textoEnviando: string
  children: ReactNode
}

/** Botão de envio que se desabilita e mostra progresso durante o envio. */
export function BotaoEnviar({ enviando, textoEnviando, children, disabled, ...props }: BotaoEnviarProps) {
  return (
    <Button type="submit" disabled={enviando || disabled} aria-busy={enviando} {...props}>
      {enviando ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {enviando ? textoEnviando : children}
    </Button>
  )
}
