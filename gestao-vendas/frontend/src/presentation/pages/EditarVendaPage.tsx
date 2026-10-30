import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAtualizarVenda, useAuth, useProdutos, useVenda } from '@/application'
import { MENSAGEM_SOMENTE_DONO, podeAlterar, type VendaFormDados } from '@/domain'
import { EstadoErro, ListaCarregando } from '@/presentation/components/EstadosDaTela'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
import { Button } from '@/presentation/components/ui/button'
import { VendaForm } from '@/presentation/forms/VendaForm'
import { formatarMoeda } from '@/presentation/lib/format'
import { voltarPara } from '@/presentation/lib/navegacao'

export function EditarVendaPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { usuario } = useAuth()
  const venda = useVenda(Number(id))
  // Todos os produtos do próprio usuário (a venda pode ser de um produto que já foi excluído).
  const produtos = useProdutos({ somenteMeus: true })
  const { atualizar } = useAtualizarVenda()
  const destino = voltarPara(location.state, `/comissoes/${id}`)
  const voltar = () => navigate(destino)

  async function salvar(dados: VendaFormDados) {
    if (!venda.dados) return
    const atualizada = await atualizar(venda.dados, dados)
    toast.success('Venda atualizada', {
      description: `Comissão recalculada: ${formatarMoeda(atualizada.comissao.valor)}.`,
    })
    navigate(destino)
  }

  const erro = venda.status === 'erro' ? venda : produtos.status === 'erro' ? produtos : null

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" className="-ml-2.5" onClick={voltar}>
        <ArrowLeft aria-hidden="true" />
        Voltar
      </Button>
      <section aria-labelledby="titulo-editar" className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
        <h1 id="titulo-editar" className="mb-5 text-xl font-semibold">
          Editar Venda
        </h1>
        {erro ? (
          <EstadoErro mensagem={erro.erro} onTentarNovamente={erro.recarregar} />
        ) : venda.status === 'sucesso' && !podeAlterar(usuario, venda.dados.dono) ? (
          <Alert variant="destructive">
            <AlertDescription>{MENSAGEM_SOMENTE_DONO}</AlertDescription>
          </Alert>
        ) : venda.status === 'sucesso' && produtos.status === 'sucesso' ? (
          <VendaForm
            produtos={produtos.dados}
            venda={venda.dados}
            textoSalvar="Salvar alterações"
            onSalvar={salvar}
            onCancelar={voltar}
          />
        ) : (
          <ListaCarregando linhas={3} rotulo="Carregando venda" />
        )}
      </section>
    </div>
  )
}
