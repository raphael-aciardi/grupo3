import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLogin } from '@/application'
import { CredenciaisInvalidasError, loginSchema, type LoginDados } from '@/domain'
import { BotaoEnviar } from '@/presentation/components/BotaoEnviar'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
import { Button } from '@/presentation/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/presentation/components/ui/form'
import { Input } from '@/presentation/components/ui/input'
import { aplicarErrosDoServidor } from '@/presentation/lib/errosDoServidor'

/** Acesso com login e senha (o gerenciador de senhas do navegador reconhece os dois campos). */
export function LoginForm({ onEntrou }: { onEntrou: () => void }) {
  const { entrar, executando } = useLogin()
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const form = useForm<LoginDados>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: '', senha: '' },
  })

  async function enviar(dados: LoginDados) {
    setErroGeral(null)
    try {
      await entrar(dados.login, dados.senha)
      onEntrou()
    } catch (erro) {
      if (erro instanceof CredenciaisInvalidasError) {
        // A API não diz qual dos dois está errado; o login fica e só a senha é limpa.
        setErroGeral(erro.message)
        form.setValue('senha', '')
        form.setFocus('senha')
        return
      }
      setErroGeral(aplicarErrosDoServidor(erro, form.setError, ['login', 'senha']))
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

        <FormField
          control={form.control}
          name="login"
          render={({ field }) => (
            <FormItem className="text-left">
              <FormLabel>Login</FormLabel>
              <FormControl>
                <Input
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Digite seu login"
                  autoFocus
                  className="h-10"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="senha"
          render={({ field }) => (
            <FormItem className="text-left">
              <FormLabel>Senha</FormLabel>
              <div className="relative">
                <FormControl>
                  <Input
                    type={mostrarSenha ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Digite sua senha"
                    className="h-10 pr-11"
                    {...field}
                  />
                </FormControl>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={mostrarSenha}
                >
                  {mostrarSenha ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <BotaoEnviar enviando={executando} textoEnviando="Entrando…" className="h-10 w-full">
          Entrar
        </BotaoEnviar>
      </form>
    </Form>
  )
}
