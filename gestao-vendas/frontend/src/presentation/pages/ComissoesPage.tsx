import { BadgeCheck, CircleDollarSign, Clock, FilterX, Receipt } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useHistorico, useProdutos } from '@/application'
import { paginar } from '@/domain'
import { CartaoIndicador } from '@/presentation/components/CartaoIndicador'
import { EstadoErro, EstadoVazio, ListaCarregando } from '@/presentation/components/EstadosDaTela'
import { FiltrosVendas } from '@/presentation/components/FiltrosVendas'
import { Paginacao } from '@/presentation/components/Paginacao'
import { TabelaVendas } from '@/presentation/components/TabelaVendas'
import { Button } from '@/presentation/components/ui/button'
import { useFiltroNaUrl } from '@/presentation/hooks/useFiltroNaUrl'

/** Comissões (quadro 5): filtros, totais previsto/recebido/pendente e a lista de comissões. */
export function ComissoesPage() {
  const { filtro, aplicar, pagina, irParaPagina } = useFiltroNaUrl()
  const historico = useHistorico(filtro)
  const produtos = useProdutos()
  const totais = historico.dados?.totais
  const paginaAtual = paginar(historico.dados?.vendas ?? [], pagina)
  const temFiltro = Boolean(
    filtro.de || filtro.ate || filtro.produto !== undefined || filtro.fornecedor || filtro.usuario !== undefined,
  )

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Comissões</h1>

      <div className="rounded-xl border bg-card p-4 shadow-xs">
        <FiltrosVendas
          key={JSON.stringify(filtro)}
          id="comissoes"
          produtos={produtos.dados ?? []}
          aplicado={filtro}
          onBuscar={aplicar}
        />
      </div>

      <section aria-label="Totais do filtro" aria-busy={historico.status === 'carregando'} className="grid gap-4 sm:grid-cols-3">
        <CartaoIndicador cor="verde" icone={CircleDollarSign} titulo="Total previsto" valor={totais?.totalComissao} />
        <CartaoIndicador cor="azul" icone={BadgeCheck} titulo="Total recebido" valor={totais?.totalRecebido} />
        <CartaoIndicador cor="laranja" icone={Clock} titulo="Total pendente" valor={totais?.totalPendente} />
      </section>

      <div className="rounded-xl border bg-card shadow-xs">
        {historico.status === 'carregando' && !historico.dados ? (
          <div className="p-4">
            <ListaCarregando linhas={5} rotulo="Carregando comissões" />
          </div>
        ) : historico.status === 'erro' ? (
          <div className="p-4">
            <EstadoErro mensagem={historico.erro} onTentarNovamente={historico.recarregar} />
          </div>
        ) : paginaAtual.total === 0 ? (
          <div className="p-4">
            {temFiltro ? (
              <EstadoVazio
                icone={FilterX}
                titulo="Nenhuma comissão com esses filtros"
                descricao="Tente outro período, produto, fornecedor ou vendedor."
                acao={
                  <Button variant="outline" onClick={() => aplicar({})}>
                    Limpar filtros
                  </Button>
                }
              />
            ) : (
              <EstadoVazio
                icone={Receipt}
                titulo="Nenhuma comissão ainda"
                descricao="Cada venda registrada gera uma comissão, que aparece aqui."
                acao={
                  <Button asChild>
                    <Link to="/vendas/nova">Registrar venda</Link>
                  </Button>
                }
              />
            )}
          </div>
        ) : (
          <>
            <TabelaVendas vendas={paginaAtual.itens} legenda="Comissões do filtro atual, com o status de pagamento" />
            {paginaAtual.totalPaginas > 1 ? (
              <div className="flex items-center justify-between gap-2 border-t p-4">
                <p className="text-sm text-muted-foreground">{paginaAtual.total} comissões</p>
                <Paginacao
                  pagina={paginaAtual.pagina}
                  totalPaginas={paginaAtual.totalPaginas}
                  onPaginaChange={irParaPagina}
                  rotulo="comissões"
                />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
