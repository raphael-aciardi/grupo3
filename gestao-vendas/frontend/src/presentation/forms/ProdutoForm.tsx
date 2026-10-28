import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { useSalvarProduto } from '@/application'
import {
  calcularComissao,
  categoriasDe,
  criarProdutoSchema,
  formatarDecimalBR,
  fornecedoresDe,
  parseDecimalBR,
  type Produto,
  type ProdutoFormDados,
  type ProdutoFormValores,
} from '@/domain'
import { AreaFoto } from '@/presentation/components/AreaFoto'
import { BotaoEnviar } from '@/presentation/components/BotaoEnviar'
import { InputComAdorno } from '@/presentation/components/InputComAdorno'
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
import { Textarea } from '@/presentation/components/ui/textarea'
import { aplicarErrosDoServidor } from '@/presentation/lib/errosDoServidor'
import { formatarMoeda } from '@/presentation/lib/format'

interface ProdutoFormProps {
  produto?: Produto
  /** Para sugerir categorias e fornecedores já usados. */
  existentes: Produto[]
  onSalvo: (produto: Produto) => void
  onCancelar: () => void
}

const CAMPOS = ['nome', 'categoria', 'fornecedor', 'descricao', 'preco', 'percentualComissao', 'foto'] as const

function valoresIniciais(produto?: Produto): ProdutoFormValores {
  return {
    nome: produto?.nome ?? '',
    categoria: produto?.categoria ?? '',
    fornecedor: produto?.fornecedor ?? '',
    descricao: produto?.descricao ?? '',
    preco: produto ? formatarDecimalBR(produto.preco) : '',
    percentualComissao: produto ? String(produto.percentualComissao).replace('.', ',') : '',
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

export function ProdutoForm({ produto, existentes, onSalvo, onCancelar }: ProdutoFormProps) {
  const edicao = produto !== undefined
  const { salvar, salvando } = useSalvarProduto()
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const schema = useMemo(() => criarProdutoSchema({ fotoObrigatoria: !edicao }), [edicao])
  const form = useForm<ProdutoFormValores, unknown, ProdutoFormDados>({
    resolver: zodResolver(schema),
    defaultValues: valoresIniciais(produto),
  })

  const [precoTexto, percentualTexto] = useWatch({ control: form.control, name: ['preco', 'percentualComissao'] })
  const preco = parseDecimalBR(precoTexto)
  const percentual = parseDecimalBR(percentualTexto)
  const comissaoPorUnidade =
    preco > 0 && percentual >= 0 && percentual <= 100 ? calcularComissao(1, preco, percentual) : null

  async function enviar(dados: ProdutoFormDados) {
    setErroGeral(null)
    try {
      const salvo = await salvar(produto?.id, dados)
      toast.success(edicao ? 'Produto atualizado.' : 'Produto cadastrado.')
      onSalvo(salvo)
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
            name="nome"
            render={({ field }) => (
              <FormItem className="md:col-span-2">
                <FormLabel>
                  Nome <Obrigatorio />
                </FormLabel>
                <FormControl>
                  <Input placeholder="Ex.: Notebook Dell Inspiron" maxLength={120} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="categoria"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Categoria <Obrigatorio />
                </FormLabel>
                <FormControl>
                  <Input placeholder="Ex.: Informática" list="sugestoes-categoria" maxLength={60} {...field} />
                </FormControl>
                <datalist id="sugestoes-categoria">
                  {categoriasDe(existentes).map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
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
                <FormControl>
                  <Input placeholder="Ex.: Dell" list="sugestoes-fornecedor" maxLength={80} {...field} />
                </FormControl>
                <datalist id="sugestoes-fornecedor">
                  {fornecedoresDe(existentes).map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="preco"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Preço (R$) <Obrigatorio />
                </FormLabel>
                <FormControl>
                  <InputComAdorno prefixo="R$" inputMode="decimal" placeholder="0,00" autoComplete="off" {...field} />
                </FormControl>
                <FormDescription>Sugerido como valor ao registrar uma venda.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="percentualComissao"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Comissão (%) <Obrigatorio />
                </FormLabel>
                <FormControl>
                  <InputComAdorno sufixo="%" inputMode="decimal" placeholder="Ex.: 5" autoComplete="off" {...field} />
                </FormControl>
                <FormDescription aria-live="polite">
                  {comissaoPorUnidade !== null
                    ? `Você ganha ${formatarMoeda(comissaoPorUnidade)} por unidade vendida a preço de tabela.`
                    : 'De 0 a 100. Vale para as próximas vendas.'}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="descricao"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Descrição (opcional)</FormLabel>
                <FormControl>
                  <Textarea rows={5} maxLength={500} placeholder="Digite uma descrição..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="foto"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {edicao ? (
                    'Foto do produto (opcional)'
                  ) : (
                    <>
                      Foto do produto <Obrigatorio />
                    </>
                  )}
                </FormLabel>
                <FormControl>
                  <AreaFoto
                    arquivo={field.value}
                    fotoAtualUrl={produto?.fotoUrl}
                    descricaoFotoAtual={produto ? `Foto atual de ${produto.nome}` : undefined}
                    name={field.name}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    onArquivoChange={(arquivo) => {
                      field.onChange(arquivo)
                      void form.trigger('foto')
                    }}
                  />
                </FormControl>
                {edicao ? <FormDescription>Deixe sem escolher para manter a foto atual.</FormDescription> : null}
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {edicao ? (
          <p className="text-sm text-muted-foreground">
            Mudar o percentual não altera as comissões de vendas já registradas.
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancelar} disabled={salvando} className="sm:min-w-28">
            Cancelar
          </Button>
          <BotaoEnviar enviando={salvando} textoEnviando="Salvando…" className="sm:min-w-32">
            {edicao ? 'Salvar alterações' : 'Salvar Produto'}
          </BotaoEnviar>
        </div>
      </form>
    </Form>
  )
}
