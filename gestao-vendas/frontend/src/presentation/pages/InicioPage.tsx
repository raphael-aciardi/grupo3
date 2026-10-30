import { BadgeCheck, CalendarDays, CircleDollarSign, Clock, Info, Receipt, ShoppingCart } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, useHistorico, usePreferencias, useResumo } from '@/application'
import { comissoesPrevistas, ehAdmin, evolucaoMensal, hojeISO, type Id } from '@/domain'
import { CartaoIndicador } from '@/presentation/components/CartaoIndicador'
import { EstadoErro, EstadoVazio } from '@/presentation/components/EstadosDaTela'
import { GraficoEvolucao, LegendaEvolucao } from '@/presentation/components/GraficoEvolucao'
import { SeletorVendedor } from '@/presentation/components/SeletorVendedor'
import { StatusComissaoBadge } from '@/presentation/components/StatusComissaoBadge'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
import { Button } from '@/presentation/components/ui/button'
import { Label } from '@/presentation/components/ui/label'
import { Skeleton } from '@/presentation/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/presentation/components/ui/table'
import { formatarData, formatarMoeda } from '@/presentation/lib/format'

/**
 * Início do protótipo (quadro 2): 4 indicadores, gráfico de evolução e últimas vendas.
 * O administrador vê os números de todos e pode escolher um vendedor (RF16).
 */
export function InicioPage() {
  const { usuario } = useAuth()
  const admin = ehAdmin(usuario)
  const [vendedor, setVendedor] = useState<Id | undefined>(undefined)
  const resumo = useResumo({ usuario: vendedor })
  const historico = useHistorico({ usuario: vendedor })
  const { preferencias } = usePreferencias()
  const hoje = hojeISO()

  const evolucao = useMemo(
    () => (historico.dados ? evolucaoMensal(historico.dados.vendas, new Date(), 6) : undefined),
    [historico.dados],
  )
  const ultimas = historico.dados?.vendas.slice(0, 5)
  const pendentes = historico.dados?.vendas.filter((v) => v.comissao.status === 'PENDENTE').length ?? 0

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Olá!</h1>
          <p className="text-sm text-muted-foreground">
            {admin ? (
              <span>{vendedor === undefined ? 'Resumo de todos os vendedores.' : 'Resumo do vendedor escolhido.'}</span>
            ) : (
              <>
                <span className="hidden sm:inline">Aqui está um resumo das suas informações.</span>
                <span className="sm:hidden">Resumo do período</span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Hoje</span>
          <span className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-3 text-sm tabular-nums shadow-xs">
            <time dateTime={hoje}>{formatarData(hoje)}</time>
            <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
          </span>
        </div>
      </div>

      {admin ? (
        <div className="grid max-w-xs gap-1.5">
          <Label htmlFor="inicio-vendedor" className="text-muted-foreground">
            Vendedor
          </Label>
          <SeletorVendedor id="inicio-vendedor" valor={vendedor} onChange={setVendedor} className="bg-card" />
        </div>
      ) : null}

      {preferencias.avisoPendentesNoInicio && pendentes > 0 ? (
        <Alert className="border-warning/30 bg-warning-muted/40">
          <Info aria-hidden="true" />
          <AlertDescription className="text-foreground">
            {admin ? 'Há' : 'Você tem'} {pendentes} {pendentes === 1 ? 'comissão pendente' : 'comissões pendentes'}.{' '}
            <Link to="/comissoes" className="font-medium text-primary underline underline-offset-4">
              Ver comissões
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      <section aria-label="Resumo das comissões">
        {resumo.status === 'erro' ? (
          <EstadoErro mensagem={resumo.erro} onTentarNovamente={resumo.recarregar} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <CartaoIndicador
              cor="verde"
              icone={CircleDollarSign}
              titulo="Comissões previstas"
              valor={resumo.dados ? comissoesPrevistas(resumo.dados) : undefined}
              legenda="Total de comissões geradas"
            />
            <CartaoIndicador
              cor="azul"
              icone={BadgeCheck}
              titulo="Comissões recebidas"
              valor={resumo.dados?.totalRecebido}
              legenda="Já foram pagas"
            />
            <CartaoIndicador
              cor="laranja"
              icone={Clock}
              titulo="Comissões pendentes"
              valor={resumo.dados?.totalPendente}
              legenda="Aguardando pagamento"
            />
            <CartaoIndicador
              cor="roxo"
              icone={ShoppingCart}
              titulo="Total de vendas"
              valor={resumo.dados?.totalVendido}
              legenda={
                resumo.dados
                  ? `${resumo.dados.quantidadeVendas} ${resumo.dados.quantidadeVendas === 1 ? 'venda registrada' : 'vendas registradas'}`
                  : undefined
              }
            />
          </div>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section aria-labelledby="evolucao-titulo" className="min-w-0 rounded-xl border bg-card p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="evolucao-titulo" className="text-sm font-semibold">
              Evolução das comissões
            </h2>
            <LegendaEvolucao />
          </div>
          {historico.status === 'erro' ? (
            <EstadoErro mensagem={historico.erro} onTentarNovamente={historico.recarregar} />
          ) : evolucao ? (
            <GraficoEvolucao dados={evolucao} />
          ) : (
            <Skeleton className="h-64 w-full" aria-label="Carregando gráfico" />
          )}
        </section>

        <section aria-labelledby="ultimas-titulo" className="min-w-0 rounded-xl border bg-card py-4 shadow-xs sm:py-5">
          <div className="mb-2 flex items-center justify-between gap-2 px-4 sm:px-5">
            <h2 id="ultimas-titulo" className="text-sm font-semibold">
              Últimas vendas
            </h2>
            <Button asChild variant="link" size="sm" className="h-auto px-0">
              <Link to="/historico">Ver histórico</Link>
            </Button>
          </div>
          {historico.status === 'erro' ? (
            <div className="px-4">
              <EstadoErro mensagem={historico.erro} onTentarNovamente={historico.recarregar} />
            </div>
          ) : !ultimas ? (
            <div role="status" aria-label="Carregando últimas vendas" className="space-y-2 px-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : ultimas.length === 0 ? (
            <div className="px-4">
              <EstadoVazio
                icone={Receipt}
                titulo="Nenhuma venda ainda"
                descricao="Registre sua primeira venda para acompanhar a comissão."
                acao={
                  <Button asChild>
                    <Link to="/vendas/nova">Registrar venda</Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <Table className="text-xs [&_td]:px-1.5 [&_th]:px-1.5">
              <caption className="sr-only">As 5 vendas mais recentes</caption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className="sm:pl-5">
                    Produto
                  </TableHead>
                  {admin ? <TableHead scope="col">Vendedor</TableHead> : null}
                  <TableHead scope="col">Data</TableHead>
                  <TableHead scope="col">Valor</TableHead>
                  <TableHead scope="col">Comissão</TableHead>
                  <TableHead scope="col" className="sm:pr-5">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ultimas.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="max-w-32 sm:pl-5">
                      <Link
                        to={`/comissoes/${v.id}`}
                        state={{ voltarPara: '/' }}
                        className="block truncate font-medium hover:underline"
                      >
                        {v.produtoNome}
                      </Link>
                    </TableCell>
                    {admin ? <TableCell className="max-w-24 truncate">{v.dono.nome}</TableCell> : null}
                    <TableCell className="text-muted-foreground tabular-nums">{formatarData(v.dataVenda)}</TableCell>
                    <TableCell className="tabular-nums">{formatarMoeda(v.valorTotal)}</TableCell>
                    <TableCell className="tabular-nums">{formatarMoeda(v.comissao.valor)}</TableCell>
                    <TableCell className="sm:pr-5">
                      <StatusComissaoBadge status={v.comissao.status} dataRecebimento={v.comissao.dataRecebimento} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      </div>
    </div>
  )
}
