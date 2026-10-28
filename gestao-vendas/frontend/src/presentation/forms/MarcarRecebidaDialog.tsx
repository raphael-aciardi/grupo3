import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { hojeISO, marcarRecebidaSchema, type MarcarRecebidaDados, type VendaDetalhada } from '@/domain'
import { BotaoEnviar } from '@/presentation/components/BotaoEnviar'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
import { Button } from '@/presentation/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/presentation/components/ui/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/presentation/components/ui/form'
import { Input } from '@/presentation/components/ui/input'
import { aplicarErrosDoServidor } from '@/presentation/lib/errosDoServidor'
import { formatarData, formatarMoeda } from '@/presentation/lib/format'

interface MarcarRecebidaDialogProps {
  venda: VendaDetalhada | null
  onFechar: () => void
  onConfirmar: (venda: VendaDetalhada, dataRecebimento: string) => Promise<void>
}

export function MarcarRecebidaDialog({ venda, onFechar, onConfirmar }: MarcarRecebidaDialogProps) {
  return (
    <Dialog open={venda !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent>
        {venda ? <Conteudo key={venda.id} venda={venda} onFechar={onFechar} onConfirmar={onConfirmar} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function Conteudo({ venda, onFechar, onConfirmar }: { venda: VendaDetalhada } & Omit<MarcarRecebidaDialogProps, 'venda'>) {
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const form = useForm<MarcarRecebidaDados>({
    resolver: zodResolver(marcarRecebidaSchema),
    defaultValues: { dataRecebimento: hojeISO() },
  })

  async function enviar({ dataRecebimento }: MarcarRecebidaDados) {
    setErroGeral(null)
    try {
      await onConfirmar(venda, dataRecebimento)
      onFechar()
    } catch (erro) {
      setErroGeral(aplicarErrosDoServidor(erro, form.setError, ['dataRecebimento']))
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(enviar)} noValidate className="space-y-4">
        <DialogHeader>
          <DialogTitle>Marcar comissão como recebida</DialogTitle>
          <DialogDescription>
            {formatarMoeda(venda.comissao.valor)} da venda de {venda.produtoNome} em {formatarData(venda.dataVenda)}.
          </DialogDescription>
        </DialogHeader>

        {erroGeral ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{erroGeral}</AlertDescription>
          </Alert>
        ) : null}

        <FormField
          control={form.control}
          name="dataRecebimento"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data do recebimento</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onFechar} disabled={form.formState.isSubmitting}>
            Cancelar
          </Button>
          <BotaoEnviar enviando={form.formState.isSubmitting} textoEnviando="Salvando…">
            Marcar como recebida
          </BotaoEnviar>
        </DialogFooter>
      </form>
    </Form>
  )
}
