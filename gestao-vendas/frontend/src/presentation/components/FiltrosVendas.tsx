import { Loader2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import {
  STATUS_COMISSAO,
  fornecedoresDe,
  mesmoTexto,
  validarPeriodo,
  type FiltroVendas,
  type Produto,
  type StatusComissao,
} from '@/domain'
import { FiltroPeriodo } from '@/presentation/components/FiltroPeriodo'
import { Button } from '@/presentation/components/ui/button'
import { Label } from '@/presentation/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/components/ui/select'
import { ROTULO_STATUS } from '@/presentation/lib/format'
import { cn } from '@/presentation/lib/utils'

/** O Select do Radix não aceita item com valor vazio; "todos" representa o filtro ausente. */
const TODOS = 'todos'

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
 * Os valores só valem ao clicar no botão (ou Enter).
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
  const [rascunho, setRascunho] = useState<FiltroVendas>(aplicado)
  const erroPeriodo = validarPeriodo(rascunho.de, rascunho.ate)
  const fornecedores = fornecedoresDe(produtos)
  const produtosDoFornecedor = rascunho.fornecedor
    ? produtos.filter((p) => mesmoTexto(p.fornecedor, rascunho.fornecedor ?? ''))
    : produtos

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (erroPeriodo) return
    onBuscar(rascunho)
  }

  const botao = (
    <Button type="submit" disabled={buscando || Boolean(erroPeriodo)} className={cn(botaoAbaixo ? 'w-full sm:w-auto sm:min-w-40' : 'w-full lg:w-auto lg:min-w-24')}>
      {buscando ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {textoBotao}
    </Button>
  )

  return (
    <form role="search" aria-label="Filtrar vendas" onSubmit={enviar} noValidate className="space-y-4">
      <div
        className={cn(
          'grid gap-3 sm:grid-cols-2 lg:items-end',
          mostrarStatus
            ? 'lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]'
            : 'lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]',
        )}
      >
        <div className="grid gap-1.5 sm:col-span-2 lg:col-span-1">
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

        {botaoAbaixo ? null : <div className="sm:col-span-2 lg:col-span-1">{botao}</div>}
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
