import type { ComponentProps } from 'react'
import { Input } from '@/presentation/components/ui/input'
import { cn } from '@/presentation/lib/utils'

interface InputComAdornoProps extends ComponentProps<typeof Input> {
  prefixo?: string
  sufixo?: string
}

/** Input com "R$" à esquerda ou "%" à direita (decorativos; o rótulo diz a unidade). */
export function InputComAdorno({ prefixo, sufixo, className, ...props }: InputComAdornoProps) {
  return (
    <div className="relative">
      {prefixo ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
          {prefixo}
        </span>
      ) : null}
      <Input className={cn(prefixo && 'pl-10', sufixo && 'pr-9', 'tabular-nums', className)} {...props} />
      {sufixo ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
          {sufixo}
        </span>
      ) : null}
    </div>
  )
}
