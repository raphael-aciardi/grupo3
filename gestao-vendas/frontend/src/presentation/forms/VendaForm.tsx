import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import {
  STATUS_COMISSAO,
  calcularComissao,
  formatarDecimalBR,
  fornecedoresDe,
  hojeISO,
  mesmoTexto,
  parseDecimalBR,
  percentualAplicavel,
  vendaSchema,
  type Produto,
  type VendaDetalhada,
  type VendaFormDados,
  type VendaFormValores,
} from '@/domain'
import { AreaFoto } from '@/presentation/components/AreaFoto'
import { BotaoEnviar } from '@/presentation/components/BotaoEnviar'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
import { Button } from '@/presentation/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/presentation/components/ui/form'
import { Input } from '@/presentation/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/components/ui/select'
import { Textarea } from '@/presentation/components/ui/textarea'
import { aplicarErrosDoServidor } from '@/presentation/lib/errosDoServidor'
import { ROTULO_STATUS, formatarMoeda, formatarPercentual } from '@/presentation/lib/format'

const CAMPOS = ['produtoId', 'fornecedor', 'valorVenda', 'dataVenda', 'status', 'observacao', 'foto'] as const

interface VendaFormProps {
  /** Produtos que podem ser escolhidos (na criação, só os ativos). */
  produtos: Produto[]
  /** Presente na edição. */
  venda?: VendaDetalhada
  textoSalvar: string
  onSalvar: (dados: VendaFormDados) => Promise<void>
  onCancelar: () => void
}

function valoresIniciais(venda?: VendaDetalhada): VendaFormValores {
  if (venda) {
    return {
      produtoId: String(venda.produtoId),
      fornecedor: venda.produtoFornecedor,
      valorVenda: formatarDecimalBR(venda.valorTotal),
      dataVenda: venda.dataVenda,
      status: venda.comissao.status,
      observacao: venda.observacao ?? '',
      foto: undefined,
    }
  }
  return {
    produtoId: '',
    fornecedor: '',
    valorVenda: '',
    dataVenda: hojeISO(),
    status: 'PENDENTE',
    observacao: '',
    foto: undefined,
  }
}

function Obrigatorio() {
  return (
    <span className="text-destructive" aria-hidden="true">
      *
    </span>
  )
}

/**
 * "Registrar Venda" do protótipo (quadro 4), em duas colunas.
 * O fornecedor vem do produto escolhido; escolher um fornecedor filtra a lista de produtos.
 * "Status da venda" é o status inicial da comissão (Recebida = recebida na data da venda).
 */
export function VendaForm({ produtos, venda, textoSalvar, onSalvar, onCancelar }: VendaFormProps) {
  const edicao = venda !== undefined
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const form = useForm<VendaFormValores, unknown, VendaFormDados>({
    resolver: zodResolver(vendaSchema),
    defaultValues: valoresIniciais(venda),
  })
  const enviando = form.formState.isSubmitting

  const [produtoId, fornecedor, valorTexto] = useWatch({
    control: form.control,
    name: ['produtoId', 'fornecedor', 'valorVenda'],
  })
  const fornecedores = fornecedoresDe(produtos)
  const produtosVisiveis = fornecedor ? produtos.filter((p) => mesmoTexto(p.fornecedor, fornecedor)) : produtos
  const produto = produtos.find((p) => String(p.id) === produtoId)

  // Prévia da comissão com a mesma regra do domínio (o servidor confirma ao salvar).
  const valor = parseDecimalBR(valorTexto)
  const percentual = venda
    ? percentualAplicavel({ percentualProduto: produto?.percentualComissao ?? 0, comissaoExistente: venda.comissao })
    : produto?.percentualComissao
  const comissao = percentual !== undefined && valor > 0 ? calcularComissao(1, valor, percentual) : null

  function escolherProduto(valorSelecionado: string) {
    const escolhido = produtos.find((p) => String(p.id) === valorSelecionado)
    form.setValue('produtoId', valorSelecionado, { shouldValidate: form.formState.isSubmitted })
    if (!escolhido) return
    form.setValue('fornecedor', escolhido.fornecedor, { shouldValidate: form.formState.isSubmitted })
    form.setValue('valorVenda', formatarDecimalBR(escolhido.preco), { shouldValidate: form.formState.isSubmitted })
  }

  function escolherFornecedor(valorSelecionado: string) {
    form.setValue('fornecedor', valorSelecionado, { shouldValidate: form.formState.isSubmitted })
    if (produto && !mesmoTexto(produto.fornecedor, valorSelecionado)) form.setValue('produtoId', '')
  }

  async function enviar(dados: VendaFormDados) {
    setErroGeral(null)
    try {
      await onSalvar(dados)
      if (!edicao) {
        // Pronto para a próxima venda: mantém a data e o status, limpa o resto.
        form.reset({ ...valoresIniciais(), dataVenda: dados.dataVenda, status: dados.status })
        form.setFocus('produtoId')
      }
    } catch (erro) {
      setErroGeral(aplicarErrosDoServidor(erro, form.setError, CAMPOS))
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(enviar)} noValidate className="space-y-5">
        {erroGeral ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{erroGeral}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="produtoId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Produto <Obrigatorio />
                </FormLabel>
                <Select name={field.name} value={field.value} disabled={edicao} onValueChange={escolherProduto}>
                  <FormControl>
                    <SelectTrigger ref={field.ref} onBlur={field.onBlur} className="w-full">
                      <SelectValue placeholder="Selecione o produto" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {produtosVisiveis.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {edicao ? <FormDescription>O produto não muda na edição.</FormDescription> : null}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="fornecedor"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Fornecedor <Obrigatorio />
                </FormLabel>
                <Select name={field.name} value={field.value} disabled={edicao} onValueChange={escolherFornecedor}>
                  <FormControl>
                    <SelectTrigger ref={field.ref} onBlur={field.onBlur} className="w-full">
                      <SelectValue placeholder="Selecione o fornecedor" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {fornecedores.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="valorVenda"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Valor da venda (R$) <Obrigatorio />
                </FormLabel>
                <FormControl>
                  <Input inputMode="decimal" placeholder="Ex.: 1.000,00" autoComplete="off" className="tabular-nums" {...field} />
                </FormControl>
                <FormDescription aria-live="polite" data-testid="comissao-calculada">
                  {comissao !== null && percentual !== undefined
                    ? `Comissão: ${formatarMoeda(comissao)} (${formatarPercentual(percentual)})`
                    : 'A comissão é calculada pelo percentual do produto.'}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="dataVenda"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Data da venda <Obrigatorio />
                </FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="space-y-5">
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Status da venda <Obrigatorio />
                  </FormLabel>
                  <Select name={field.name} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger ref={field.ref} onBlur={field.onBlur} className="w-full">
                        <SelectValue placeholder="Selecione o status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {STATUS_COMISSAO.map((s) => (
                        <SelectItem key={s} value={s}>
                          {ROTULO_STATUS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>Status da comissão. “Recebida” usa a data da venda como recebimento.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="foto"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Foto do produto (opcional)</FormLabel>
                  <FormControl>
                    <AreaFoto
                      arquivo={field.value}
                      fotoAtualUrl={venda?.fotoUrl}
                      descricaoFotoAtual="Foto anexada à venda"
                      name={field.name}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      onArquivoChange={(arquivo) => {
                        field.onChange(arquivo)
                        void form.trigger('foto')
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="observacao"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Observações (opcional)</FormLabel>
                <FormControl>
                  <Textarea rows={4} maxLength={500} placeholder="Digite uma observação..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancelar} disabled={enviando} className="sm:min-w-28">
            Cancelar
          </Button>
          <BotaoEnviar enviando={enviando} textoEnviando="Salvando…" className="sm:min-w-32">
            {textoSalvar}
          </BotaoEnviar>
        </div>
      </form>
    </Form>
  )
}
