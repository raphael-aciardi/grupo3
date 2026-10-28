import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import type { PontoEvolucao } from '@/domain'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/presentation/components/ui/chart'
import {
  formatarMesCurto,
  formatarMesPorExtenso,
  formatarMoeda,
  formatarNumero,
} from '@/presentation/lib/format'

const SERIES = {
  previstas: { label: 'Previstas', color: 'var(--chart-1)' },
  recebidas: { label: 'Recebidas', color: 'var(--chart-2)' },
  pendentes: { label: 'Pendentes', color: 'var(--chart-3)' },
} satisfies ChartConfig

type Serie = keyof typeof SERIES
const ORDEM: Serie[] = ['previstas', 'recebidas', 'pendentes']

/** Legenda do protótipo: bolinha colorida + nome, no canto superior direito. */
export function LegendaEvolucao() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
      {ORDEM.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ backgroundColor: SERIES[s].color }} />
          {SERIES[s].label}
        </li>
      ))}
    </ul>
  )
}

interface DicaProps {
  active?: boolean
  label?: string | number
  payload?: ReadonlyArray<{ dataKey?: unknown; value?: unknown }>
}

function DicaEvolucao({ active, label, payload }: DicaProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="grid min-w-44 gap-1.5 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium">{formatarMesPorExtenso(String(label))}</p>
      {ORDEM.map((s) => {
        const item = payload.find((p) => p.dataKey === s)
        return (
          <div key={s} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: SERIES[s].color }} />
              {SERIES[s].label}
            </span>
            <span className="font-medium tabular-nums">{formatarMoeda(Number(item?.value ?? 0))}</span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Gráfico de linhas "Evolução das comissões" (Previstas, Recebidas, Pendentes por mês).
 * Os mesmos números ficam numa tabela oculta para leitores de tela.
 */
export function GraficoEvolucao({ dados }: { dados: PontoEvolucao[] }) {
  return (
    <figure>
      <ChartContainer config={SERIES} className="aspect-auto h-64 w-full" aria-hidden="true">
        <AreaChart data={dados} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <defs>
            {ORDEM.map((s) => (
              <linearGradient key={s} id={`grad-${s}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={SERIES[s].color} stopOpacity={s === 'pendentes' ? 0 : 0.25} />
                <stop offset="95%" stopColor={SERIES[s].color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="mes" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={formatarMesCurto} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={52}
            tickMargin={4}
            tickFormatter={(v: number) => formatarNumero(v)}
          />
          <ChartTooltip cursor content={<DicaEvolucao />} />
          {ORDEM.map((s) => (
            <Area
              key={s}
              dataKey={s}
              type="monotone"
              stroke={SERIES[s].color}
              strokeWidth={2}
              fill={`url(#grad-${s})`}
              dot={{ r: 3, fill: SERIES[s].color, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ChartContainer>
      <figcaption className="sr-only">
        <table>
          <caption>Comissões por mês</caption>
          <thead>
            <tr>
              <th scope="col">Mês</th>
              <th scope="col">Previstas</th>
              <th scope="col">Recebidas</th>
              <th scope="col">Pendentes</th>
            </tr>
          </thead>
          <tbody>
            {dados.map((p) => (
              <tr key={p.mes}>
                <th scope="row">{formatarMesPorExtenso(p.mes)}</th>
                <td>{formatarMoeda(p.previstas)}</td>
                <td>{formatarMoeda(p.recebidas)}</td>
                <td>{formatarMoeda(p.pendentes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  )
}
