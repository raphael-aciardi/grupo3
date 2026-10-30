import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useAuth, useRedefinirSenha } from '@/application'
import { redefinirSenhaSchema, type RedefinirSenhaDados, type Usuario } from '@/domain'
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

interface RedefinirSenhaDialogProps {
  usuario: Usuario | null
  onFechar: () => void
  /** Chamado depois de redefinir, para recarregar a lista (a senha passa a ser provisória). */
  onRedefinida: () => void
}

/** O admin define uma senha provisória; a pessoa precisa trocá-la no próximo acesso. */
export function RedefinirSenhaDialog({ usuario, onFechar, onRedefinida }: RedefinirSenhaDialogProps) {
  return (
    <Dialog open={usuario !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent>
        {usuario ? <Conteudo key={usuario.id} usuario={usuario} onFechar={onFechar} onRedefinida={onRedefinida} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function Conteudo({ usuario, onFechar, onRedefinida }: RedefinirSenhaDialogProps & { usuario: Usuario }) {
  const { usuario: logado } = useAuth()
  const { redefinir, redefinindo } = useRedefinirSenha()
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const form = useForm<RedefinirSenhaDados>({
    resolver: zodResolver(redefinirSenhaSchema),
    defaultValues: { novaSenha: '', confirmacao: '' },
  })

  async function enviar(dados: RedefinirSenhaDados) {
    setErroGeral(null)
    try {
      await redefinir(usuario.id, dados.novaSenha)
      toast.success(`Senha de ${usuario.nome} redefinida.`, {
        description:
          usuario.id === logado?.id
            ? 'Entre de novo com a senha provisória para escolher a definitiva.'
            : 'Passe a senha provisória para a pessoa; ela troca no próximo acesso.',
      })
      onRedefinida()
      onFechar()
    } catch (erro) {
      setErroGeral(aplicarErrosDoServidor(erro, form.setError, ['novaSenha', 'confirmacao']))
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(enviar)} noValidate className="space-y-4">
        <DialogHeader>
          <DialogTitle>Redefinir senha</DialogTitle>
          <DialogDescription>
            {usuario.nome} (login {usuario.login}) será desconectado e precisará trocar esta senha no próximo acesso.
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
          name="novaSenha"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Senha provisória</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="new-password"
                  maxLength={72}
                  placeholder="Mínimo de 6 caracteres"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmacao"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirmar senha provisória</FormLabel>
              <FormControl>
                <Input type="password" autoComplete="new-password" maxLength={72} placeholder="Repita a senha" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onFechar} disabled={redefinindo}>
            Cancelar
          </Button>
          <BotaoEnviar enviando={redefinindo} textoEnviando="Redefinindo…">
            Redefinir senha
          </BotaoEnviar>
        </DialogFooter>
      </form>
    </Form>
  )
}
