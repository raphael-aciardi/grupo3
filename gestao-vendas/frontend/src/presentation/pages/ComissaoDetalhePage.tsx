import { ArrowLeft, CheckCircle2, Pencil, Trash2, Undo2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth, useExcluirVenda, useMarcarComissao, useProdutos, useVenda } from '@/application'
import { ehAdmin, mensagemDoErro, podeAlterar, type VendaDetalhada } from '@/domain'
import { ConfirmarAcaoDialog } from '@/presentation/components/ConfirmarAcaoDialog'
import { EstadoErro, ListaCarregando } from '@/presentation/components/EstadosDaTela'
import { StatusComissaoBadge } from '@/presentation/components/StatusComissaoBadge'
import { Button } from '@/presentation/components/ui/button'
import { Card } from '@/presentation/components/ui/card'
import { MarcarRecebidaDialog } from '@/presentation/forms/MarcarRecebidaDialog'
import { formatarData, formatarMoeda, formatarPercentual } from '@/presentation/lib/format'
import { voltarPara } from '@/presentation/lib/navegacao'

/** Detalhes da Comissão (quadro 10), com as ações de status, edição e exclusão da venda. */
export function ComissaoDetalhePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { usuario } = useAuth()
  const venda = useVenda(Number(id))
  const produtos = useProdutos()
  const { marcarRecebida, marcarPendente } = useMarcarComissao()
  const { excluir } = useExcluirVenda()
  const [receberAberto, setReceberAberto] = useState(false)
  const [pendenteAberto, setPendenteAberto] = useState(false)
  const [excluirAberto, setExcluirAberto] = useState(false)
  const destino = voltarPara(location.state, '/comissoes')

  const v = venda.dados
  // O admin vê as vendas de todos, mas só o dono altera a venda e a comissão (a API responde 403).
  const podeEditar = v ? podeAlterar(usuario, v.dono) : false
  const produto = produtos.dados?.find((p) => p.id === v?.produtoId)
  const foto = v?.fotoUrl ?? produto?.fotoUrl

  async function confirmarRecebida(alvo: VendaDetalhada, dataRecebimento: string) {
    await marcarRecebida(alvo.comissao, dataRecebimento)
    toast.success('Comissão marcada como recebida.')
    venda.recarregar()
  }

  async function executar(operacao: () => Promise<unknown>, sucesso: string, depois: () => void) {
    try {
      await operacao()
      toast.success(sucesso)
      depois()
    } catch (erro) {
      toast.error(mensagemDoErro(erro))
      throw erro
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Detalhes da Comissão</h1>

      {venda.status === 'erro' ? (
        <EstadoErro mensagem={venda.erro} onTentarNovamente={venda.recarregar} />
      ) : !v ? (
        <ListaCarregando linhas={3} rotulo="Carregando comissão" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card className="flex-col gap-5 p-5 sm:flex-row sm:items-start">
            <div className="flex h-40 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted sm:aspect-[4/3] sm:h-auto sm:w-48">
              {foto ? (
                <img src={foto} alt={`Foto de ${v.produtoNome}`} className="size-full object-contain sm:object-cover" />
              ) : (
                <span className="text-sm text-muted-foreground">Sem foto</span>
              )}
            </div>
            <div className="min-w-0 space-y-4">
              <div>
                <h2 className="text-lg font-semibold">{v.produtoNome}</h2>
                <dl className="mt-2 space-y-1 text-sm">
                  {ehAdmin(usuario) ? <Linha rotulo="Vendedor">{v.dono.nome}</Linha> : null}
                  <Linha rotulo="Fornecedor">{v.produtoFornecedor || '—'}</Linha>
                  <Linha rotulo="Categoria">{v.produtoCategoria || '—'}</Linha>
                  <Linha rotulo="Data da venda">{formatarData(v.dataVenda)}</Linha>
                </dl>
              </div>
              <dl className="space-y-1 text-sm">
                <Linha rotulo="Valor da venda">{formatarMoeda(v.valorTotal)}</Linha>
                <Linha rotulo="Percentual de comissão">{formatarPercentual(v.comissao.percentual)}</Linha>
                <Linha rotulo="Valor da comissão" destaque>
                  {formatarMoeda(v.comissao.valor)}
                </Linha>
              </dl>
            </div>
          </Card>

          <Card className="gap-4 p-5">
            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Status da Comissão</h2>
              <StatusComissaoBadge
                status={v.comissao.status}
                dataRecebimento={v.comissao.dataRecebimento}
                className="px-4 py-1 text-sm"
              />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm text-muted-foreground">Data de pagamento</h3>
              <p
                className={`border-l-4 pl-2 text-sm tabular-nums ${v.comissao.dataRecebimento ? 'border-success' : 'border-warning'}`}
              >
                {v.comissao.dataRecebimento ? formatarData(v.comissao.dataRecebimento) : 'Aguardando pagamento'}
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm text-muted-foreground">Observações</h3>
              <p className="text-sm whitespace-pre-line">{v.observacao || 'Nenhuma observação.'}</p>
            </div>
            <div className="pt-1">
              {!podeEditar ? (
                <p className="text-sm text-muted-foreground">
                  Somente {v.dono.nome} pode alterar esta venda e a comissão.
                </p>
              ) : v.comissao.status === 'PENDENTE' ? (
                <Button className="w-full sm:w-auto" onClick={() => setReceberAberto(true)}>
                  <CheckCircle2 aria-hidden="true" />
                  Marcar como recebida
                </Button>
              ) : (
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => setPendenteAberto(true)}>
                  <Undo2 aria-hidden="true" />
                  Voltar para pendente
                </Button>
              )}
            </div>
          </Card>
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" className="sm:min-w-28" onClick={() => navigate(destino)}>
          <ArrowLeft aria-hidden="true" />
          Voltar
        </Button>
        {v && podeEditar ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => navigate(`/vendas/${v.id}/editar`, { state: { voltarPara: location.pathname } })}
            >
              <Pencil aria-hidden="true" />
              Editar venda
            </Button>
            <Button
              variant="outline"
              className="border-destructive/30 text-destructive hover:bg-destructive-muted hover:text-destructive"
              onClick={() => setExcluirAberto(true)}
            >
              <Trash2 aria-hidden="true" />
              Excluir venda
            </Button>
          </div>
        ) : null}
      </div>

      <MarcarRecebidaDialog
        venda={receberAberto && v ? v : null}
        onFechar={() => setReceberAberto(false)}
        onConfirmar={confirmarRecebida}
      />

      <ConfirmarAcaoDialog
        aberto={pendenteAberto}
        onAbertoChange={setPendenteAberto}
        titulo="Voltar comissão para pendente?"
        descricao={`A data de pagamento${
          v?.comissao.dataRecebimento ? ` (${formatarData(v.comissao.dataRecebimento)})` : ''
        } será apagada.`}
        textoConfirmar="Voltar para pendente"
        onConfirmar={() =>
          executar(
            async () => {
              if (v) await marcarPendente(v.comissao)
            },
            'Comissão voltou para pendente.',
            venda.recarregar,
          )
        }
      />

      <ConfirmarAcaoDialog
        aberto={excluirAberto}
        onAbertoChange={setExcluirAberto}
        titulo="Confirmar exclusão?"
        descricao={
          <>
            Tem certeza que deseja excluir a venda de <strong className="text-foreground">{v?.produtoNome}</strong> e
            a comissão de {v ? formatarMoeda(v.comissao.valor) : ''}?
            <br />
            Essa ação não poderá ser desfeita.
          </>
        }
        textoConfirmar="Excluir"
        destrutivo
        onConfirmar={() =>
          executar(
            async () => {
              if (v) await excluir(v.id)
            },
            'Venda excluída.',
            () => navigate(destino.startsWith('/comissoes/') ? '/comissoes' : destino),
          )
        }
      />
    </div>
  )
}

function Linha({ rotulo, children, destaque = false }: { rotulo: string; children: ReactNode; destaque?: boolean }) {
  return (
    <div className="flex flex-wrap gap-x-1.5">
      <dt className="text-muted-foreground">{rotulo}:</dt>
      <dd className={destaque ? 'font-bold tabular-nums' : 'tabular-nums'}>{children}</dd>
    </div>
  )
}
