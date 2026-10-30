import { Building2, Download, FileSpreadsheet, FileX, HandCoins, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useAuth, useHistorico, useProdutos, type Historico } from '@/application'
import {
  ehAdmin,
  gerarCsv,
  hojeISO,
  paginar,
  relatorioPorFornecedor,
  type FiltroVendas,
  type VendaDetalhada,
} from '@/domain'
import { EstadoErro, EstadoVazio, ListaCarregando } from '@/presentation/components/EstadosDaTela'
import { FiltrosVendas } from '@/presentation/components/FiltrosVendas'
import { Paginacao } from '@/presentation/components/Paginacao'
import { StatusComissaoBadge } from '@/presentation/components/StatusComissaoBadge'
import { Button } from '@/presentation/components/ui/button'
import { Card } from '@/presentation/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/presentation/components/ui/table'
import { useFiltroNaUrl } from '@/presentation/hooks/useFiltroNaUrl'
import { baixarArquivo } from '@/presentation/lib/download'
import {
  ROTULO_STATUS,
  formatarData,
  formatarMoeda,
  formatarPercentual,
  formatarPeriodo,
} from '@/presentation/lib/format'
import { cn } from '@/presentation/lib/utils'

type TipoRelatorio = 'vendas' | 'comissoes' | 'fornecedor'

const TIPOS: Array<{ tipo: TipoRelatorio; titulo: string; descricao: string; icone: LucideIcon; cor: string }> = [
  {
    tipo: 'vendas',
    titulo: 'Relatório de Vendas',
    descricao: 'Veja o resumo de todas as vendas realizadas.',
    icone: FileSpreadsheet,
    cor: 'bg-success-muted text-success',
  },
  {
    tipo: 'comissoes',
    titulo: 'Relatório de Comissões',
    descricao: 'Acompanhe as comissões geradas e recebidas.',
    icone: HandCoins,
    cor: 'bg-info-muted text-info',
  },
  {
    tipo: 'fornecedor',
    titulo: 'Relatório por Fornecedor',
    descricao: 'Veja o desempenho de cada fornecedor.',
    icone: Building2,
    cor: 'bg-purple-muted text-purple',
  },
]

/** Relatórios (quadro 7): filtros com status, "Gerar Relatório" e três tipos de relatório com CSV. */
export function RelatoriosPage() {
  const { filtro, aplicar } = useFiltroNaUrl()
  const produtos = useProdutos()
  const [tipo, setTipo] = useState<TipoRelatorio | null>(null)
  const [gerado, setGerado] = useState(false)

  function gerar(novo: FiltroVendas) {
    aplicar(novo)
    setGerado(true)
    setTipo((t) => t ?? 'vendas')
  }

  function escolher(t: TipoRelatorio) {
    setTipo(t)
    setGerado(true)
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Relatórios</h1>

      <div className="rounded-xl border bg-card p-4 shadow-xs">
        <FiltrosVendas
          key={JSON.stringify(filtro)}
          id="relatorios"
          produtos={produtos.dados ?? []}
          aplicado={filtro}
          onBuscar={gerar}
          mostrarStatus
          textoBotao="Gerar Relatório"
          botaoAbaixo
          extra={
            <p className="text-sm text-muted-foreground">
              {formatarPeriodo(filtro.de, filtro.ate) ?? 'Todo o período'}
              {filtro.status ? ` · ${ROTULO_STATUS[filtro.status]}` : ''}
            </p>
          }
        />
      </div>

      <ul className="grid gap-4 sm:grid-cols-3" aria-label="Tipos de relatório">
        {TIPOS.map((t) => {
          const ativo = tipo === t.tipo
          return (
            <li key={t.tipo}>
              <button
                type="button"
                aria-pressed={ativo}
                onClick={() => escolher(t.tipo)}
                className={cn(
                  'flex h-full w-full flex-col items-start gap-3 rounded-xl border bg-card p-5 text-left shadow-xs transition-colors hover:border-ring',
                  'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                  ativo && 'border-primary ring-1 ring-primary',
                )}
              >
                <span className={cn('flex size-10 items-center justify-center rounded-lg', t.cor)}>
                  <t.icone className="size-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold">{t.titulo}</span>
                <span className="text-sm text-muted-foreground">{t.descricao}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {gerado && tipo ? <Relatorio key={`${tipo}-${JSON.stringify(filtro)}`} tipo={tipo} filtro={filtro} /> : null}
    </div>
  )
}

function Relatorio({ tipo, filtro }: { tipo: TipoRelatorio; filtro: FiltroVendas }) {
  const { usuario } = useAuth()
  const historico = useHistorico(filtro)
  const titulo = TIPOS.find((t) => t.tipo === tipo)?.titulo ?? 'Relatório'
  const periodo = formatarPeriodo(filtro.de, filtro.ate) ?? 'Todo o período'
  // Com um vendedor escolhido, o cabeçalho diz de quem são os números (o nome vem das vendas).
  const vendedor = filtro.usuario !== undefined ? historico.dados?.vendas[0]?.dono.nome : undefined

  return (
    <Card role="region" className="gap-0 py-0" aria-labelledby="relatorio-titulo">
      <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="relatorio-titulo" className="font-semibold">
            {titulo}
          </h2>
          <p className="text-sm text-muted-foreground">
            {periodo}
            {filtro.status ? ` · ${ROTULO_STATUS[filtro.status]}` : ''}
            {vendedor ? ` · Vendedor: ${vendedor}` : ''}
          </p>
        </div>
        {historico.status === 'sucesso' && historico.dados.vendas.length > 0 ? (
          <Button variant="outline" onClick={() => baixarCsv(tipo, historico.dados, ehAdmin(usuario))}>
            <Download aria-hidden="true" />
            Baixar CSV
          </Button>
        ) : null}
      </div>
      {historico.status === 'carregando' && !historico.dados ? (
        <div className="p-4">
          <ListaCarregando linhas={4} rotulo="Gerando relatório" />
        </div>
      ) : historico.status === 'erro' ? (
        <div className="p-4">
          <EstadoErro mensagem={historico.erro} onTentarNovamente={historico.recarregar} />
        </div>
      ) : !historico.dados || historico.dados.vendas.length === 0 ? (
        <div className="p-4">
          <EstadoVazio icone={FileX} titulo="Nada para mostrar" descricao="Não há vendas com esses filtros. Ajuste e gere de novo." />
        </div>
      ) : tipo === 'fornecedor' ? (
        <TabelaFornecedores dados={historico.dados} />
      ) : (
        <TabelaPaginada vendas={historico.dados.vendas} tipo={tipo} rodape={<Rodape tipo={tipo} dados={historico.dados} />} />
      )}
    </Card>
  )
}

function TabelaPaginada({ vendas, tipo, rodape }: { vendas: VendaDetalhada[]; tipo: TipoRelatorio; rodape: ReactNode }) {
  const [pagina, setPagina] = useState(1)
  const { usuario } = useAuth()
  const mostrarVendedor = ehAdmin(usuario)
  const atual = paginar(vendas, pagina)
  const comissoes = tipo === 'comissoes'
  return (
    <>
      <Table>
        <caption className="sr-only">{comissoes ? 'Comissões do relatório' : 'Vendas do relatório'}</caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Data</TableHead>
            <TableHead scope="col">Produto</TableHead>
            {mostrarVendedor ? <TableHead scope="col">Vendedor</TableHead> : null}
            <TableHead scope="col">Fornecedor</TableHead>
            {comissoes ? null : <TableHead scope="col">Categoria</TableHead>}
            <TableHead scope="col" className="text-right">
              Valor da venda
            </TableHead>
            {comissoes ? (
              <>
                <TableHead scope="col" className="text-right">
                  %
                </TableHead>
                <TableHead scope="col" className="text-right">
                  Comissão
                </TableHead>
                <TableHead scope="col">Status</TableHead>
                <TableHead scope="col">Data de pagamento</TableHead>
              </>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {atual.itens.map((v) => (
            <TableRow key={v.id}>
              <TableCell className="tabular-nums">{formatarData(v.dataVenda)}</TableCell>
              <TableCell className="font-medium">{v.produtoNome}</TableCell>
              {mostrarVendedor ? <TableCell>{v.dono.nome}</TableCell> : null}
              <TableCell>{v.produtoFornecedor || '—'}</TableCell>
              {comissoes ? null : <TableCell>{v.produtoCategoria || '—'}</TableCell>}
              <TableCell className="text-right tabular-nums">{formatarMoeda(v.valorTotal)}</TableCell>
              {comissoes ? (
                <>
                  <TableCell className="text-right tabular-nums">{formatarPercentual(v.comissao.percentual)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatarMoeda(v.comissao.valor)}</TableCell>
                  <TableCell>
                    <StatusComissaoBadge status={v.comissao.status} dataRecebimento={v.comissao.dataRecebimento} />
                  </TableCell>
                  <TableCell className="tabular-nums">{formatarData(v.comissao.dataRecebimento)}</TableCell>
                </>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
        {rodape}
        {atual.totalPaginas > 1 ? (
          <Paginacao pagina={atual.pagina} totalPaginas={atual.totalPaginas} onPaginaChange={setPagina} rotulo="relatório" />
        ) : null}
      </div>
    </>
  )
}

function Rodape({ tipo, dados }: { tipo: TipoRelatorio; dados: Historico }) {
  const t = dados.totais
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
      <div className="flex gap-1.5">
        <dt className="text-muted-foreground">Vendas:</dt>
        <dd className="font-semibold tabular-nums">{t.quantidadeVendas}</dd>
      </div>
      <div className="flex gap-1.5">
        <dt className="text-muted-foreground">Total vendido:</dt>
        <dd className="font-semibold tabular-nums">{formatarMoeda(t.totalVendido)}</dd>
      </div>
      {tipo === 'comissoes' ? (
        <>
          <div className="flex gap-1.5">
            <dt className="text-muted-foreground">Previsto:</dt>
            <dd className="font-semibold tabular-nums">{formatarMoeda(t.totalComissao)}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-muted-foreground">Recebido:</dt>
            <dd className="font-semibold text-success tabular-nums">{formatarMoeda(t.totalRecebido)}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-muted-foreground">Pendente:</dt>
            <dd className="font-semibold text-warning tabular-nums">{formatarMoeda(t.totalPendente)}</dd>
          </div>
        </>
      ) : null}
    </dl>
  )
}

function TabelaFornecedores({ dados }: { dados: Historico }) {
  const linhas = relatorioPorFornecedor(dados.vendas)
  const t = dados.totais
  return (
    <Table>
      <caption className="sr-only">Desempenho por fornecedor</caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead scope="col">Fornecedor</TableHead>
          <TableHead scope="col" className="text-right">
            Vendas
          </TableHead>
          <TableHead scope="col" className="text-right">
            Total vendido
          </TableHead>
          <TableHead scope="col" className="text-right">
            Comissão prevista
          </TableHead>
          <TableHead scope="col" className="text-right">
            Recebida
          </TableHead>
          <TableHead scope="col" className="text-right">
            Pendente
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {linhas.map((l) => (
          <TableRow key={l.fornecedor}>
            <TableCell className="font-medium">{l.fornecedor}</TableCell>
            <TableCell className="text-right tabular-nums">{l.quantidadeVendas}</TableCell>
            <TableCell className="text-right tabular-nums">{formatarMoeda(l.totalVendido)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatarMoeda(l.totalComissao)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatarMoeda(l.totalRecebido)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatarMoeda(l.totalPendente)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableHead scope="row">Total</TableHead>
          <TableCell className="text-right tabular-nums">{t.quantidadeVendas}</TableCell>
          <TableCell className="text-right tabular-nums">{formatarMoeda(t.totalVendido)}</TableCell>
          <TableCell className="text-right tabular-nums">{formatarMoeda(t.totalComissao)}</TableCell>
          <TableCell className="text-right tabular-nums">{formatarMoeda(t.totalRecebido)}</TableCell>
          <TableCell className="text-right tabular-nums">{formatarMoeda(t.totalPendente)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )
}

function baixarCsv(tipo: TipoRelatorio, dados: Historico, comVendedor: boolean) {
  const data = hojeISO()
  if (tipo === 'fornecedor') {
    const csv = gerarCsv(
      ['Fornecedor', 'Vendas', 'Total vendido (R$)', 'Comissão prevista (R$)', 'Recebida (R$)', 'Pendente (R$)'],
      relatorioPorFornecedor(dados.vendas).map((l) => [
        l.fornecedor,
        String(l.quantidadeVendas),
        l.totalVendido,
        l.totalComissao,
        l.totalRecebido,
        l.totalPendente,
      ]),
    )
    baixarArquivo(`relatorio-fornecedores-${data}.csv`, csv, 'text/csv;charset=utf-8')
    return
  }
  if (tipo === 'comissoes') {
    const csv = gerarCsv(
      [
        'Data',
        'Produto',
        ...(comVendedor ? ['Vendedor'] : []),
        'Fornecedor',
        'Valor da venda (R$)',
        'Percentual (%)',
        'Comissão (R$)',
        'Status',
        'Data de pagamento',
      ],
      dados.vendas.map((v) => [
        formatarData(v.dataVenda),
        v.produtoNome,
        ...(comVendedor ? [v.dono.nome] : []),
        v.produtoFornecedor,
        v.valorTotal,
        v.comissao.percentual,
        v.comissao.valor,
        ROTULO_STATUS[v.comissao.status],
        v.comissao.dataRecebimento ? formatarData(v.comissao.dataRecebimento) : undefined,
      ]),
    )
    baixarArquivo(`relatorio-comissoes-${data}.csv`, csv, 'text/csv;charset=utf-8')
    return
  }
  const csv = gerarCsv(
    ['Data', 'Produto', ...(comVendedor ? ['Vendedor'] : []), 'Fornecedor', 'Categoria', 'Valor da venda (R$)', 'Observações'],
    dados.vendas.map((v) => [
      formatarData(v.dataVenda),
      v.produtoNome,
      ...(comVendedor ? [v.dono.nome] : []),
      v.produtoFornecedor,
      v.produtoCategoria,
      v.valorTotal,
      v.observacao,
    ]),
  )
  baixarArquivo(`relatorio-vendas-${data}.csv`, csv, 'text/csv;charset=utf-8')
}
