import { ChevronRight } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/application'
import { ehAdmin, type VendaDetalhada } from '@/domain'
import { StatusComissaoBadge } from '@/presentation/components/StatusComissaoBadge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/presentation/components/ui/table'
import { formatarData, formatarMoeda } from '@/presentation/lib/format'

interface TabelaVendasProps {
  vendas: VendaDetalhada[]
  /** Descrição para leitores de tela. */
  legenda: string
}

/** Link para os detalhes da comissão, lembrando a tela (com filtros) para o botão Voltar. */
function useDestinoDetalhe() {
  const location = useLocation()
  const navigate = useNavigate()
  const state = { voltarPara: `${location.pathname}${location.search}` }
  return {
    state,
    abrir: (v: VendaDetalhada) => navigate(`/comissoes/${v.id}`, { state }),
  }
}

/**
 * Tabela do protótipo (Data, Produto, Fornecedor, Valor da venda, Comissão, Status).
 * O administrador ganha a coluna Vendedor (dono da venda).
 * No celular vira uma lista de cartões. Cada linha abre os detalhes da comissão.
 */
export function TabelaVendas({ vendas, legenda }: TabelaVendasProps) {
  const { state, abrir } = useDestinoDetalhe()
  const { usuario } = useAuth()
  const mostrarVendedor = ehAdmin(usuario)

  return (
    <>
      <div className="hidden md:block">
        <Table>
          <caption className="sr-only">{legenda}</caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col">Data</TableHead>
              <TableHead scope="col">Produto</TableHead>
              {mostrarVendedor ? <TableHead scope="col">Vendedor</TableHead> : null}
              <TableHead scope="col">Fornecedor</TableHead>
              <TableHead scope="col">Valor da venda</TableHead>
              <TableHead scope="col">Comissão</TableHead>
              <TableHead scope="col">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vendas.map((v) => (
              <TableRow key={v.id} className="cursor-pointer" onClick={() => abrir(v)}>
                <TableCell className="h-12 text-muted-foreground tabular-nums">{formatarData(v.dataVenda)}</TableCell>
                <TableCell className="max-w-56">
                  <Link
                    to={`/comissoes/${v.id}`}
                    state={state}
                    onClick={(e) => e.stopPropagation()}
                    className="block truncate font-medium hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    aria-label={`${v.produtoNome}, venda de ${formatarData(v.dataVenda)}: ver detalhes da comissão`}
                  >
                    {v.produtoNome}
                  </Link>
                </TableCell>
                {mostrarVendedor ? <TableCell className="max-w-40 truncate">{v.dono.nome}</TableCell> : null}
                <TableCell className="text-muted-foreground">{v.produtoFornecedor || '—'}</TableCell>
                <TableCell className="tabular-nums">{formatarMoeda(v.valorTotal)}</TableCell>
                <TableCell className="tabular-nums">{formatarMoeda(v.comissao.valor)}</TableCell>
                <TableCell>
                  <StatusComissaoBadge status={v.comissao.status} dataRecebimento={v.comissao.dataRecebimento} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y md:hidden" aria-label={legenda}>
        {vendas.map((v) => (
          <li key={v.id}>
            <Link
              to={`/comissoes/${v.id}`}
              state={state}
              className="flex items-center gap-3 px-4 py-3 focus-visible:bg-accent focus-visible:outline-none"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-medium">{v.produtoNome}</p>
                  <StatusComissaoBadge status={v.comissao.status} dataRecebimento={v.comissao.dataRecebimento} />
                </div>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {formatarData(v.dataVenda)} · {v.produtoFornecedor || '—'}
                  {mostrarVendedor ? ` · Vendedor: ${v.dono.nome}` : ''}
                </p>
                <p className="mt-1 text-sm tabular-nums">
                  {formatarMoeda(v.valorTotal)}{' '}
                  <span className="text-muted-foreground">· comissão</span>{' '}
                  <span className="font-semibold">{formatarMoeda(v.comissao.valor)}</span>
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
