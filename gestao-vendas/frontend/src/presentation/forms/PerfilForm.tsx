import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useAtualizarPerfil, useAuth } from '@/application'
import { perfilSchema, type PerfilDados } from '@/domain'
import { BotaoEnviar } from '@/presentation/components/BotaoEnviar'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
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
import { aplicarErrosDoServidor } from '@/presentation/lib/errosDoServidor'

/** Perfil: nome exibido no menu do usuário. */
export function PerfilForm() {
  const { usuario } = useAuth()
  const { salvarPerfil, salvando } = useAtualizarPerfil()
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const form = useForm<PerfilDados>({
    resolver: zodResolver(perfilSchema),
    defaultValues: { nome: usuario?.nome ?? '' },
  })

  async function enviar(dados: PerfilDados) {
    setErroGeral(null)
    try {
      const atualizado = await salvarPerfil(dados.nome)
      form.reset({ nome: atualizado.nome })
      toast.success('Perfil atualizado.')
    } catch (erro) {
      setErroGeral(aplicarErrosDoServidor(erro, form.setError, ['nome']))
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(enviar)} noValidate className="space-y-4">
        {erroGeral ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{erroGeral}</AlertDescription>
          </Alert>
        ) : null}
        <FormField
          control={form.control}
          name="nome"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome</FormLabel>
              <FormControl>
                <Input autoComplete="name" maxLength={80} placeholder="Digite seu nome" {...field} />
              </FormControl>
              <FormDescription>Aparece no menu do usuário, no topo da tela.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <BotaoEnviar enviando={salvando} textoEnviando="Salvando…" className="w-full">
          Salvar
        </BotaoEnviar>
      </form>
    </Form>
  )
}
