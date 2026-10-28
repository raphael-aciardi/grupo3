import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useAlterarSenha } from '@/application'
import { alterarSenhaSchema, type AlterarSenhaDados } from '@/domain'
import { BotaoEnviar } from '@/presentation/components/BotaoEnviar'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/presentation/components/ui/form'
import { Input } from '@/presentation/components/ui/input'
import { aplicarErrosDoServidor } from '@/presentation/lib/errosDoServidor'

const CAMPOS = [
  { nome: 'senhaAtual', rotulo: 'Senha atual', placeholder: 'Digite a senha atual', autoComplete: 'current-password' },
  { nome: 'novaSenha', rotulo: 'Nova senha', placeholder: 'Digite a nova senha', autoComplete: 'new-password' },
  {
    nome: 'confirmacao',
    rotulo: 'Confirmar nova senha',
    placeholder: 'Confirme a nova senha',
    autoComplete: 'new-password',
  },
] as const

const VAZIO: AlterarSenhaDados = { senhaAtual: '', novaSenha: '', confirmacao: '' }

/** "Alterar senha" de Configurações (quadro 8). */
export function AlterarSenhaForm() {
  const { alterarSenha, executando } = useAlterarSenha()
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const form = useForm<AlterarSenhaDados>({ resolver: zodResolver(alterarSenhaSchema), defaultValues: VAZIO })

  async function enviar(dados: AlterarSenhaDados) {
    setErroGeral(null)
    try {
      await alterarSenha(dados.senhaAtual, dados.novaSenha)
      toast.success('Senha alterada.')
      form.reset(VAZIO)
    } catch (erro) {
      setErroGeral(aplicarErrosDoServidor(erro, form.setError, ['senhaAtual', 'novaSenha', 'confirmacao']))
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

        {CAMPOS.map((c) => (
          <FormField
            key={c.nome}
            control={form.control}
            name={c.nome}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{c.rotulo}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete={c.autoComplete} placeholder={c.placeholder} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}

        <BotaoEnviar enviando={executando} textoEnviando="Salvando…" className="w-full">
          Salvar
        </BotaoEnviar>
      </form>
    </Form>
  )
}
