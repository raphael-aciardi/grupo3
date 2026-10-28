import { CalendarDays } from 'lucide-react'
import { useId, useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { ptBR } from 'react-day-picker/locale'
import { fimDoMes, hojeISO, inicioDoAno, inicioDoMes, paraISO } from '@/domain'
import { Button } from '@/presentation/components/ui/button'
import { Calendar } from '@/presentation/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/presentation/components/ui/popover'
import { formatarPeriodo } from '@/presentation/lib/format'
import { cn } from '@/presentation/lib/utils'

export interface ValorPeriodo {
  de?: string
  ate?: string
}

interface FiltroPeriodoProps {
  id: string
  valor: ValorPeriodo
  onChange: (valor: ValorPeriodo) => void
  className?: string
}

/** "2025-04-10" -> Date local (sem deslocamento de fuso). */
function paraData(iso?: string): Date | undefined {
  if (!iso) return undefined
  const [a, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(a, m - 1, d)
}

function atalhos(): Array<{ rotulo: string; valor: ValorPeriodo }> {
  const hoje = new Date()
  const mesPassado = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)
  return [
    { rotulo: 'Este mês', valor: { de: inicioDoMes(hoje), ate: fimDoMes(hoje) } },
    { rotulo: 'Mês passado', valor: { de: inicioDoMes(mesPassado), ate: fimDoMes(mesPassado) } },
    { rotulo: 'Este ano', valor: { de: inicioDoAno(hoje), ate: hojeISO(hoje) } },
  ]
}

/**
 * Campo "Período" do protótipo no padrão Date Range Picker do shadcn/ui:
 * botão com "01/04/2025 - 30/04/2025" e ícone de calendário, que abre um Calendar
 * (modo intervalo, em português) num Popover, com atalhos.
 */
export function FiltroPeriodo({ id, valor, onChange, className }: FiltroPeriodoProps) {
  const [aberto, setAberto] = useState(false)
  const idValor = useId()
  const texto = formatarPeriodo(valor.de, valor.ate)
  const selecionado: DateRange | undefined = valor.de ? { from: paraData(valor.de), to: paraData(valor.ate) } : undefined

  function escolher(intervalo: DateRange | undefined) {
    onChange({
      de: intervalo?.from ? paraISO(intervalo.from) : undefined,
      ate: intervalo?.to ? paraISO(intervalo.to) : undefined,
    })
  }

  function aplicarAtalho(novo: ValorPeriodo) {
    onChange(novo)
    setAberto(false)
  }

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          aria-labelledby={`${id}-rotulo ${idValor}`}
          className={cn(
            'w-full min-w-0 justify-between bg-card px-3 font-normal shadow-xs has-[>svg]:px-3 hover:bg-card',
            className,
          )}
        >
          <span id={idValor} className={cn('truncate tabular-nums', !texto && 'text-muted-foreground')}>
            {texto ?? 'Todo o período'}
          </span>
          <CalendarDays className="text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="range"
          locale={ptBR}
          selected={selecionado}
          onSelect={escolher}
          defaultMonth={selecionado?.from}
          numberOfMonths={1}
          autoFocus
        />
        <div className="flex flex-wrap gap-2 border-t p-3">
          {atalhos().map((a) => (
            <Button key={a.rotulo} type="button" variant="outline" size="sm" onClick={() => aplicarAtalho(a.valor)}>
              {a.rotulo}
            </Button>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={() => aplicarAtalho({})}>
            Todo o período
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
