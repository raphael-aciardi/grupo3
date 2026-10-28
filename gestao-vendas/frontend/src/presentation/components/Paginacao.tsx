import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/presentation/components/ui/pagination'
import { cn } from '@/presentation/lib/utils'

interface PaginacaoProps {
  pagina: number
  totalPaginas: number
  onPaginaChange: (pagina: number) => void
  /** O que está sendo paginado, para o leitor de tela ("produtos", "vendas"). */
  rotulo: string
  className?: string
}

/** No máximo 5 números visíveis, ao redor da página atual. */
function paginasVisiveis(pagina: number, total: number): number[] {
  const tamanho = Math.min(5, total)
  const inicio = Math.min(Math.max(1, pagina - 2), total - tamanho + 1)
  return Array.from({ length: tamanho }, (_, i) => inicio + i)
}

const QUADRADO = 'size-8 border bg-card shadow-xs'

/**
 * Paginação do protótipo ("<  1  2  3  >", atual em azul-marinho), montada com o
 * componente Pagination do shadcn/ui; os itens são botões porque a página muda sem recarregar.
 */
export function Paginacao({ pagina, totalPaginas, onPaginaChange, rotulo, className }: PaginacaoProps) {
  return (
    <Pagination aria-label={`Paginação de ${rotulo}`} className={cn('mx-0 w-auto justify-end', className)}>
      <PaginationContent className="gap-1.5">
        <PaginationItem>
          <PaginationPrevious asChild size="icon" className={cn(QUADRADO, 'px-0 sm:pl-0')}>
            <button type="button" onClick={() => onPaginaChange(pagina - 1)} disabled={pagina <= 1}>
              <ChevronLeft aria-hidden="true" />
            </button>
          </PaginationPrevious>
        </PaginationItem>
        {paginasVisiveis(pagina, totalPaginas).map((n) => (
          <PaginationItem key={n}>
            <PaginationLink
              asChild
              isActive={n === pagina}
              className={cn(
                QUADRADO,
                'tabular-nums',
                n === pagina && 'border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground',
              )}
            >
              <button type="button" onClick={() => onPaginaChange(n)} aria-label={`Página ${n}`}>
                {n}
              </button>
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext asChild size="icon" className={cn(QUADRADO, 'px-0 sm:pr-0')}>
            <button type="button" onClick={() => onPaginaChange(pagina + 1)} disabled={pagina >= totalPaginas}>
              <ChevronRight aria-hidden="true" />
            </button>
          </PaginationNext>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
