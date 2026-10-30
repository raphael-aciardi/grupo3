import { Package, Pencil, Plus, Search, SearchX, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth, useDesativarProduto, useProdutos } from '@/application'
import {
  categoriasDe,
  ehAdmin,
  filtrarProdutos,
  fornecedoresDe,
  mensagemDoErro,
  paginar,
  podeAlterar,
  type Produto,
} from '@/domain'
import { ConfirmarAcaoDialog } from '@/presentation/components/ConfirmarAcaoDialog'
import { EstadoErro, EstadoVazio } from '@/presentation/components/EstadosDaTela'
import { Paginacao } from '@/presentation/components/Paginacao'
import { Button } from '@/presentation/components/ui/button'
import { Input } from '@/presentation/components/ui/input'
import { Label } from '@/presentation/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/components/ui/select'
import { Skeleton } from '@/presentation/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/presentation/components/ui/table'
import { formatarPercentual } from '@/presentation/lib/format'

const TODOS = 'todos'

/** Produtos e Materiais (quadro 3): busca, filtros, tabela com miniatura e ações, paginação. */
export function ProdutosPage() {
  const produtos = useProdutos({ somenteAtivos: true })
  const { desativar } = useDesativarProduto()
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState(TODOS)
  const [fornecedor, setFornecedor] = useState(TODOS)
  const [pagina, setPagina] = useState(1)
  const [paraExcluir, setParaExcluir] = useState<Produto | null>(null)

  const todos = useMemo(() => produtos.dados ?? [], [produtos.dados])
  const filtrados = filtrarProdutos(todos, {
    busca,
    categoria: categoria === TODOS ? undefined : categoria,
    fornecedor: fornecedor === TODOS ? undefined : fornecedor,
  })
  const paginaAtual = paginar(filtrados, pagina)
  const temFiltro = busca.trim() !== '' || categoria !== TODOS || fornecedor !== TODOS

  function limparFiltros() {
    setBusca('')
    setCategoria(TODOS)
    setFornecedor(TODOS)
    setPagina(1)
  }

  async function confirmarExclusao() {
    if (!paraExcluir) return
    try {
      await desativar(paraExcluir.id)
      toast.success(`${paraExcluir.nome} foi excluído.`)
      produtos.recarregar()
    } catch (erro) {
      toast.error(mensagemDoErro(erro))
      throw erro
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Produtos e Materiais</h1>
        <Button asChild className="w-full sm:w-auto">
          <Link to="/produtos/novo">
            <Plus aria-hidden="true" />
            Novo Produto
          </Link>
        </Button>
      </div>

      <div className="rounded-xl border bg-card shadow-xs">
        <div role="search" className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12rem_12rem]">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Label htmlFor="busca-produto" className="sr-only">
              Buscar produto
            </Label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="busca-produto"
              type="search"
              placeholder="Buscar por nome, categoria ou fornecedor..."
              className="pl-9"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value)
                setPagina(1)
              }}
            />
          </div>
          <div>
            <Label htmlFor="filtro-categoria" className="sr-only">
              Categoria
            </Label>
            <Select
              value={categoria}
              onValueChange={(v) => {
                setCategoria(v)
                setPagina(1)
              }}
            >
              <SelectTrigger id="filtro-categoria" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Categoria: todas</SelectItem>
                {categoriasDe(todos).map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="filtro-fornecedor" className="sr-only">
              Fornecedor
            </Label>
            <Select
              value={fornecedor}
              onValueChange={(v) => {
                setFornecedor(v)
                setPagina(1)
              }}
            >
              <SelectTrigger id="filtro-fornecedor" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Fornecedor: todos</SelectItem>
                {fornecedoresDe(todos).map((f) => (
                  <SelectItem key={f} value={f}>
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {produtos.status === 'carregando' && !produtos.dados ? (
          <div role="status" aria-label="Carregando produtos" className="space-y-2 p-4 pt-0">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : produtos.status === 'erro' ? (
          <div className="p-4 pt-0">
            <EstadoErro mensagem={produtos.erro} onTentarNovamente={produtos.recarregar} />
          </div>
        ) : todos.length === 0 ? (
          <div className="p-4 pt-0">
            <EstadoVazio
              icone={Package}
              titulo="Nenhum produto cadastrado"
              descricao="Cadastre os produtos que você vende, com foto, categoria, fornecedor e percentual de comissão."
              acao={
                <Button asChild>
                  <Link to="/produtos/novo">Cadastrar produto</Link>
                </Button>
              }
            />
          </div>
        ) : filtrados.length === 0 ? (
          <div className="p-4 pt-0">
            <EstadoVazio
              icone={SearchX}
              titulo="Nenhum produto encontrado"
              descricao="Tente outro termo de busca, categoria ou fornecedor."
              acao={
                temFiltro ? (
                  <Button variant="outline" onClick={limparFiltros}>
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <TabelaProdutos produtos={paginaAtual.itens} onExcluir={setParaExcluir} />
            <ListaProdutos produtos={paginaAtual.itens} onExcluir={setParaExcluir} />
            <div className="flex flex-col gap-2 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {paginaAtual.total} {paginaAtual.total === 1 ? 'produto' : 'produtos'}
              </p>
              <Paginacao
                pagina={paginaAtual.pagina}
                totalPaginas={paginaAtual.totalPaginas}
                onPaginaChange={setPagina}
                rotulo="produtos"
              />
            </div>
          </>
        )}
      </div>

      <ConfirmarAcaoDialog
        aberto={paraExcluir !== null}
        onAbertoChange={(aberto) => !aberto && setParaExcluir(null)}
        titulo="Confirmar exclusão?"
        descricao={
          <>
            Tem certeza que deseja excluir o produto <strong className="text-foreground">{paraExcluir?.nome}</strong>?
            <br />
            Essa ação não poderá ser desfeita.
          </>
        }
        textoConfirmar="Excluir"
        destrutivo
        onConfirmar={confirmarExclusao}
      />
    </div>
  )
}

interface ListaProps {
  produtos: Produto[]
  onExcluir: (p: Produto) => void
}

function Acoes({ produto, onExcluir }: { produto: Produto; onExcluir: (p: Produto) => void }) {
  const { usuario } = useAuth()
  // O admin vê os produtos de todos, mas só altera os próprios (a API responderia 403).
  if (!podeAlterar(usuario, produto.dono)) {
    return <p className="text-right text-xs text-muted-foreground">Somente leitura</p>
  }
  return (
    <div className="flex items-center justify-end gap-2">
      <Button asChild variant="outline" size="icon-sm" className="text-primary">
        <Link to={`/produtos/${produto.id}/editar`} aria-label={`Editar ${produto.nome}`}>
          <Pencil aria-hidden="true" />
        </Link>
      </Button>
      <Button
        variant="outline"
        size="icon-sm"
        className="border-destructive/20 bg-destructive-muted text-destructive hover:bg-destructive/15 hover:text-destructive"
        onClick={() => onExcluir(produto)}
        aria-label={`Excluir ${produto.nome}`}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
  )
}

function Miniatura({ produto }: { produto: Produto }) {
  return (
    <img
      src={produto.fotoUrl}
      alt={`Foto de ${produto.nome}`}
      loading="lazy"
      className="size-11 shrink-0 rounded-md border bg-muted object-cover"
    />
  )
}

function TabelaProdutos({ produtos, onExcluir }: ListaProps) {
  const { usuario } = useAuth()
  const mostrarVendedor = ehAdmin(usuario)
  return (
    <div className="hidden md:block">
      <Table>
        <caption className="sr-only">Produtos e materiais cadastrados</caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className="w-20">
              Imagem
            </TableHead>
            <TableHead scope="col">Nome</TableHead>
            <TableHead scope="col">Categoria</TableHead>
            <TableHead scope="col">Fornecedor</TableHead>
            {mostrarVendedor ? <TableHead scope="col">Vendedor</TableHead> : null}
            <TableHead scope="col">Comissão (%)</TableHead>
            <TableHead scope="col" className="text-right">
              Ações
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {produtos.map((p) => (
            <TableRow key={p.id}>
              <TableCell>
                <Miniatura produto={p} />
              </TableCell>
              <TableCell className="max-w-64 truncate font-medium">{p.nome}</TableCell>
              <TableCell className="text-muted-foreground">{p.categoria}</TableCell>
              <TableCell className="text-muted-foreground">{p.fornecedor}</TableCell>
              {mostrarVendedor ? <TableCell className="max-w-40 truncate">{p.dono.nome}</TableCell> : null}
              <TableCell className="tabular-nums">{formatarPercentual(p.percentualComissao)}</TableCell>
              <TableCell>
                <Acoes produto={p} onExcluir={onExcluir} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function ListaProdutos({ produtos, onExcluir }: ListaProps) {
  const { usuario } = useAuth()
  const mostrarVendedor = ehAdmin(usuario)
  return (
    <ul className="divide-y border-t md:hidden" aria-label="Produtos e materiais cadastrados">
      {produtos.map((p) => (
        <li key={p.id} className="flex items-center gap-3 px-4 py-3">
          <Miniatura produto={p} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{p.nome}</p>
            <p className="truncate text-sm text-muted-foreground">
              {p.categoria} · {p.fornecedor} · {formatarPercentual(p.percentualComissao)}
              {mostrarVendedor ? ` · Vendedor: ${p.dono.nome}` : ''}
            </p>
          </div>
          <Acoes produto={p} onExcluir={onExcluir} />
        </li>
      ))}
    </ul>
  )
}
