import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useProduto, useProdutos } from '@/application'
import { EstadoErro, ListaCarregando } from '@/presentation/components/EstadosDaTela'
import { Button } from '@/presentation/components/ui/button'
import { ProdutoForm } from '@/presentation/forms/ProdutoForm'

function Moldura({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2.5">
        <Link to="/produtos">
          <ArrowLeft aria-hidden="true" />
          Produtos e Materiais
        </Link>
      </Button>
      <section aria-labelledby="titulo-produto" className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
        <h1 id="titulo-produto" className="mb-5 text-xl font-semibold">
          {titulo}
        </h1>
        {children}
      </section>
    </div>
  )
}

export function NovoProdutoPage() {
  const navigate = useNavigate()
  const produtos = useProdutos()
  return (
    <Moldura titulo="Novo Produto">
      <ProdutoForm
        existentes={produtos.dados ?? []}
        onSalvo={() => navigate('/produtos')}
        onCancelar={() => navigate('/produtos')}
      />
    </Moldura>
  )
}

export function EditarProdutoPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const produto = useProduto(Number(id))
  const produtos = useProdutos()

  return (
    <Moldura titulo="Editar Produto">
      {produto.status === 'sucesso' ? (
        <ProdutoForm
          produto={produto.dados}
          existentes={produtos.dados ?? []}
          onSalvo={() => navigate('/produtos')}
          onCancelar={() => navigate('/produtos')}
        />
      ) : produto.status === 'erro' ? (
        <EstadoErro mensagem={produto.erro} onTentarNovamente={produto.recarregar} />
      ) : (
        <ListaCarregando linhas={4} rotulo="Carregando produto" />
      )}
    </Moldura>
  )
}
