import { Loader2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '@/application'
import {
  STATUS_COMISSAO,
  ehAdmin,
  fornecedoresDe,
  mesmoTexto,
  validarPeriodo,
  type FiltroVendas,
  type Produto,
  type StatusComissao,
} from '@/domain'
import { FiltroPeriodo } from '@/presentation/components/FiltroPeriodo'
import { SeletorVendedor } from '@/presentation/components/SeletorVendedor'
import { Button } from '@/presentation/components/ui/button'
import { Label } from '@/presentation/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/components/ui/select'
import { ROTULO_STATUS } from '@/presentation/lib/format'
import { cn } from '@/presentation/lib/utils'

/** O Select do Radix não aceita item com valor vazio; "todos" representa o filtro ausente. */
const TODOS = 'todos'

/**
 * Colunas da linha de filtros, por quantidade de campos depois do período (produto, fornecedor,
 * status e vendedor) e por haver ou não o botão na mesma linha. Classes escritas por extenso para o Tailwind achá-las.
 * O administrador tem um campo a mais (Vendedor), então só abre em colunas a partir de `xl`.
 */
const COLUNAS_LG: Record<string, string> = {
  '2a': 'lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]',
  '2': 'lg:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))]',
  '3a': 'lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_auto]',
  '3': 'lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]',
}
const COLUNAS_XL: Record<string, string> = {
  '3a': 'xl:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_auto]',
  '3': 'xl:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]',
  '4a': 'xl:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))_auto]',
  '4': 'xl:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))]',
}

interface FiltrosVendasProps {
  /** Prefixo dos ids (uma tela pode ter mais de um conjunto de filtros). */
  id: string
  produtos: Produto[]
  aplicado: FiltroVendas
  onBuscar: (filtro: FiltroVendas) => void
  mostrarStatus?: boolean
  textoBotao?: string
  /** Botão na linha de baixo, à direita (tela de Relatórios). */
  botaoAbaixo?: boolean
  buscando?: boolean
  /** Conteúdo extra à esquerda do botão quando ele fica abaixo. */
  extra?: ReactNode
}

/**
 * Filtros do protótipo: Período, Produto, Fornecedor (e Status nos relatórios) e o botão "Buscar".
 * O administrador ganha o filtro Vendedor. Os valores só valem ao clicar no botão (ou Enter).
 */
export function FiltrosVendas({
  id,
  produtos,
  aplicado,
  onBuscar,
  mostrarStatus = false,
  textoBotao = 'Buscar',
  botaoAbaixo = false,
  buscando = false,
  extra,
}: FiltrosVendasProps) {
  const { usuario } = useAuth()
  const admin = ehAdmin(usuario)
  const [rascunho, setRascunho] = useState<FiltroVendas>(aplicado)
  const erroPeriodo = validarPeriodo(rascunho.de, rascunho.ate)

  // Com um vendedor escolhido, só os produtos dele entram nas listas de produto e fornecedor.
  const doVendedor =
    rascunho.usuario !== undefined ? produtos.filter((p) => p.dono.id === rascunho.usuario) : produtos
  const fornecedores = fornecedoresDe(doVendedor)
  const produtosDoFornecedor = rascunho.fornecedor
    ? doVendedor.filter((p) => mesmoTexto(p.fornecedor, rascunho.fornecedor ?? ''))
    : doVendedor
  // Produtos de vendedores diferentes podem ter o mesmo nome: o admin vê de quem é cada um.
  const identificarDono = admin && rascunho.usuario === undefined && new Set(produtos.map((p) => p.dono.id)).size > 1

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (erroPeriodo) return
    onBuscar(rascunho)
  }

  const botao = (
    <Button
      type="submit"
      disabled={buscando || Boolean(erroPeriodo)}
      className={cn(botaoAbaixo ? 'w-full sm:w-auto sm:min-w-40' : 'w-full lg:w-auto lg:min-w-24')}
    >
      {buscando ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {textoBotao}
    </Button>
  )

  const campos = 2 + (mostrarStatus ? 1 : 0) + (admin ? 1 : 0)
  const chave = `${campos}${botaoAbaixo ? '' : 'a'}`
  const colunas = admin ? COLUNAS_XL[chave] : COLUNAS_LG[chave]
  const abre = admin ? 'xl' : 'lg'

  return (
    <form role="search" aria-label="Filtrar vendas" onSubmit={enviar} noValidate className="space-y-4">
      <div className={cn('grid gap-3 sm:grid-cols-2', admin ? 'xl:items-end' : 'lg:items-end', colunas)}>
        <div className={cn('grid gap-1.5 sm:col-span-2', abre === 'xl' ? 'xl:col-span-1' : 'lg:col-span-1')}>
          <Label id={`${id}-periodo-rotulo`} htmlFor={`${id}-periodo`} className="text-muted-foreground">
            Período
          </Label>
          <FiltroPeriodo
            id={`${id}-periodo`}
            valor={{ de: rascunho.de, ate: rascunho.ate }}
            onChange={(p) => setRascunho((r) => ({ ...r, de: p.de, ate: p.ate }))}
          />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-produto`} className="text-muted-foreground">
            Produto
          </Label>
          <Select
            value={rascunho.produto !== undefined ? String(rascunho.produto) : TODOS}
            onValueChange={(v) => setRascunho((r) => ({ ...r, produto: v === TODOS ? undefined : Number(v) }))}
          >
            <SelectTrigger id={`${id}-produto`} className="w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos</SelectItem>
              {produtosDoFornecedor.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.nome}
                  {identificarDono ? ` · ${p.dono.nome}` : ''}
                  {p.ativo ? '' : ' (excluído)'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-fornecedor`} className="text-muted-foreground">
            Fornecedor
          </Label>
          <Select
            value={rascunho.fornecedor ?? TODOS}
            onValueChange={(v) =>
              setRascunho((r) => {
                const fornecedor = v === TODOS ? undefined : v
                const produto = produtos.find((p) => p.id === r.produto)
                // Produto de outro fornecedor deixa de valer.
                const manterProduto = !fornecedor || (produto && mesmoTexto(produto.fornecedor, fornecedor))
                return { ...r, fornecedor, produto: manterProduto ? r.produto : undefined }
              })
            }
          >
            <SelectTrigger id={`${id}-fornecedor`} className="w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos</SelectItem>
              {fornecedores.map((f) => (
                <SelectItem key={f} value={f}>
                  {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {admin ? (
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-vendedor`} className="text-muted-foreground">
              Vendedor
            </Label>
            <SeletorVendedor
              id={`${id}-vendedor`}
              valor={rascunho.usuario}
              className="bg-card"
              onChange={(usuarioId) =>
                setRascunho((r) => {
                  const produto = produtos.find((p) => p.id === r.produto)
                  // Produto de outro vendedor deixa de valer.
                  const manterProduto = usuarioId === undefined || (produto && produto.dono.id === usuarioId)
                  return { ...r, usuario: usuarioId, produto: manterProduto ? r.produto : undefined }
                })
              }
            />
          </div>
        ) : null}

        {mostrarStatus ? (
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-status`} className="text-muted-foreground">
              Status
            </Label>
            <Select
              value={rascunho.status ?? TODOS}
              onValueChange={(v) =>
                setRascunho((r) => ({ ...r, status: v === TODOS ? undefined : (v as StatusComissao) }))
              }
            >
              <SelectTrigger id={`${id}-status`} className="w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todos</SelectItem>
                {STATUS_COMISSAO.map((s) => (
                  <SelectItem key={s} value={s}>
                    {ROTULO_STATUS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {botaoAbaixo ? null : (
          <div className={cn('sm:col-span-2', abre === 'xl' ? 'xl:col-span-1' : 'lg:col-span-1')}>{botao}</div>
        )}
      </div>

      {botaoAbaixo ? (
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>{extra}</div>
          {botao}
        </div>
      ) : null}
    </form>
  )
}
