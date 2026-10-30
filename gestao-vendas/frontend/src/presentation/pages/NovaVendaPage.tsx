import { Package } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { usePreferencias, useProdutos, useRegistrarVenda } from '@/application'
import type { VendaFormDados } from '@/domain'
import { EstadoErro, EstadoVazio, ListaCarregando } from '@/presentation/components/EstadosDaTela'
import { Button } from '@/presentation/components/ui/button'
import { VendaForm } from '@/presentation/forms/VendaForm'
import { formatarMoeda } from '@/presentation/lib/format'

/** Registrar Venda (quadro 4). */
export function NovaVendaPage() {
  const navigate = useNavigate()
  // Só os produtos do próprio usuário: o admin vê os de todos nas outras telas, mas vende apenas os seus.
  const produtos = useProdutos({ somenteAtivos: true, somenteMeus: true })
  const { registrar } = useRegistrarVenda()
  const { preferencias } = usePreferencias()

  async function salvar(dados: VendaFormDados) {
    const venda = await registrar(dados)
    const situacao = venda.comissao.status === 'RECEBIDA' ? 'já recebida' : 'pendente'
    toast.success('Venda registrada', {
      description: preferencias.comissaoNoAvisoDeVenda
        ? `Comissão de ${formatarMoeda(venda.comissao.valor)} ${situacao}.`
        : undefined,
      action: { label: 'Ver detalhes', onClick: () => navigate(`/comissoes/${venda.id}`) },
    })
  }

  return (
    <section aria-labelledby="titulo-venda" className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
      <h1 id="titulo-venda" className="mb-5 text-xl font-semibold">
        Registrar Venda
      </h1>
      {produtos.status === 'carregando' && !produtos.dados ? (
        <ListaCarregando linhas={3} rotulo="Carregando produtos" />
      ) : produtos.status === 'erro' ? (
        <EstadoErro mensagem={produtos.erro} onTentarNovamente={produtos.recarregar} />
      ) : produtos.dados && produtos.dados.length > 0 ? (
        <VendaForm produtos={produtos.dados} textoSalvar="Salvar Venda" onSalvar={salvar} onCancelar={() => navigate('/')} />
      ) : (
        <EstadoVazio
          icone={Package}
          titulo="Cadastre um produto primeiro"
          descricao="Para registrar uma venda você precisa de pelo menos um produto."
          acao={
            <Button asChild>
              <Link to="/produtos/novo">Cadastrar produto</Link>
            </Button>
          }
        />
      )}
    </section>
  )
}
