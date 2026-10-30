import { FilterX, Receipt } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useHistorico, useProdutos } from '@/application'
import { paginar } from '@/domain'
import { EstadoErro, EstadoVazio, ListaCarregando } from '@/presentation/components/EstadosDaTela'
import { FiltrosVendas } from '@/presentation/components/FiltrosVendas'
import { Paginacao } from '@/presentation/components/Paginacao'
import { TabelaVendas } from '@/presentation/components/TabelaVendas'
import { Button } from '@/presentation/components/ui/button'
import { useFiltroNaUrl } from '@/presentation/hooks/useFiltroNaUrl'

/** Histórico de Vendas e Comissões (quadro 6): filtros, tabela e paginação de 10 em 10. */
export function HistoricoPage() {
  const { filtro, aplicar, pagina, irParaPagina } = useFiltroNaUrl()
  const historico = useHistorico(filtro)
  const produtos = useProdutos()
  const paginaAtual = paginar(historico.dados?.vendas ?? [], pagina)
  const temFiltro = Boolean(
    filtro.de ||
      filtro.ate ||
      filtro.produto !== undefined ||
      filtro.fornecedor ||
      filtro.status ||
      filtro.usuario !== undefined,
  )

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Histórico</h1>

      <div className="rounded-xl border bg-card shadow-xs">
        <div className="border-b p-4">
          <FiltrosVendas
            key={JSON.stringify(filtro)}
            id="historico"
            produtos={produtos.dados ?? []}
            aplicado={filtro}
            onBuscar={aplicar}
          />
        </div>

        {historico.status === 'carregando' && !historico.dados ? (
          <div className="p-4">
            <ListaCarregando linhas={5} rotulo="Carregando vendas" />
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
                titulo="Nenhuma venda com esses filtros"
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
                titulo="Nenhuma venda registrada"
                descricao="Quando você registrar vendas, elas aparecem aqui com a comissão."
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
            <TabelaVendas vendas={paginaAtual.itens} legenda="Vendas e comissões do filtro atual" />
            <div className="flex flex-col gap-2 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {paginaAtual.total} {paginaAtual.total === 1 ? 'venda' : 'vendas'} · página {paginaAtual.pagina} de{' '}
                {paginaAtual.totalPaginas}
              </p>
              <Paginacao
                pagina={paginaAtual.pagina}
                totalPaginas={paginaAtual.totalPaginas}
                onPaginaChange={irParaPagina}
                rotulo="vendas"
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
