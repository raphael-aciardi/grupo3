import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useForm, useFormContext } from 'react-hook-form'
import { toast } from 'sonner'
import { useSalvarUsuario } from '@/application'
import {
  PAPEIS,
  ROTULO_PAPEL,
  editarUsuarioSchema,
  novoUsuarioSchema,
  type EditarUsuarioDados,
  type EditarUsuarioForm,
  type NovoUsuarioDados,
  type NovoUsuarioForm,
  type Usuario,
} from '@/domain'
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
import { aplicarErrosDoServidor } from '@/presentation/lib/errosDoServidor'

/** `null` fecha o diálogo; `'novo'` cadastra; um usuário edita. */
export type AlvoDoFormulario = Usuario | 'novo' | null

interface UsuarioFormDialogProps {
  alvo: AlvoDoFormulario
  /** Id de quem está logado: o admin não muda o próprio papel. */
  idLogado: number | undefined
  onFechar: () => void
  /** Chamado depois de salvar, para recarregar a lista. */
  onSalvo: () => void
}

const DICA_LOGIN = 'De 3 a 40 caracteres: letras minúsculas sem acento, números, ponto, hífen ou sublinhado.'

export function UsuarioFormDialog({ alvo, idLogado, onFechar, onSalvo }: UsuarioFormDialogProps) {
  return (
    <Dialog open={alvo !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent>
        {alvo === 'novo' ? <FormularioNovo onFechar={onFechar} onSalvo={onSalvo} /> : null}
        {alvo !== null && alvo !== 'novo' ? (
          <FormularioEdicao
            key={alvo.id}
            usuario={alvo}
            proprio={alvo.id === idLogado}
            onFechar={onFechar}
            onSalvo={onSalvo}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

type Comum = Pick<UsuarioFormDialogProps, 'onFechar' | 'onSalvo'>

function FormularioNovo({ onFechar, onSalvo }: Comum) {
  const { criar, salvando } = useSalvarUsuario()
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const form = useForm<NovoUsuarioForm, unknown, NovoUsuarioDados>({
    resolver: zodResolver(novoUsuarioSchema),
    defaultValues: { nome: '', login: '', papel: 'VENDEDOR', senha: '' },
  })

  async function enviar(dados: NovoUsuarioDados) {
    setErroGeral(null)
    try {
      const novo = await criar(dados)
      toast.success(`${novo.nome} foi cadastrado.`, { description: 'Passe o login e a senha provisória para a pessoa.' })
      onSalvo()
      onFechar()
    } catch (erro) {
      setErroGeral(aplicarErrosDoServidor(erro, form.setError, ['nome', 'login', 'papel', 'senha']))
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(enviar)} noValidate className="space-y-4">
        <DialogHeader>
          <DialogTitle>Novo usuário</DialogTitle>
          <DialogDescription>
            A pessoa entra com o login e a senha provisória e precisa trocar a senha no primeiro acesso.
          </DialogDescription>
        </DialogHeader>

        {erroGeral ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{erroGeral}</AlertDescription>
          </Alert>
        ) : null}

        <CampoNome />
        <CampoLogin />
        <CampoPapel />

        <FormField
          control={form.control}
          name="senha"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Senha provisória</FormLabel>
              <div className="relative">
                <FormControl>
                  <Input
                    type={mostrarSenha ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Mínimo de 6 caracteres"
                    maxLength={72}
                    className="pr-11"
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
              <FormDescription>Use uma senha que você consiga passar à pessoa com segurança.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <RodapeDoDialogo salvando={salvando} onFechar={onFechar} textoSalvar="Cadastrar usuário" />
      </form>
    </Form>
  )
}

function FormularioEdicao({ usuario, proprio, onFechar, onSalvo }: Comum & { usuario: Usuario; proprio: boolean }) {
  const { editar, salvando } = useSalvarUsuario()
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const form = useForm<EditarUsuarioForm, unknown, EditarUsuarioDados>({
    resolver: zodResolver(editarUsuarioSchema),
    defaultValues: { nome: usuario.nome, login: usuario.login, papel: usuario.papel },
  })

  async function enviar(dados: EditarUsuarioDados) {
    setErroGeral(null)
    try {
      const atualizado = await editar(usuario.id, dados)
      toast.success(`${atualizado.nome} foi atualizado.`)
      onSalvo()
      onFechar()
    } catch (erro) {
      setErroGeral(aplicarErrosDoServidor(erro, form.setError, ['nome', 'login', 'papel']))
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(enviar)} noValidate className="space-y-4">
        <DialogHeader>
          <DialogTitle>Editar usuário</DialogTitle>
          <DialogDescription>
            Altere o nome, o login ou o papel de {usuario.nome}. A senha muda em “Redefinir senha”.
          </DialogDescription>
        </DialogHeader>

        {erroGeral ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{erroGeral}</AlertDescription>
          </Alert>
        ) : null}

        <CampoNome />
        <CampoLogin />
        <CampoPapel desabilitado={proprio} />

        <RodapeDoDialogo salvando={salvando} onFechar={onFechar} textoSalvar="Salvar alterações" />
      </form>
    </Form>
  )
}

/** Os campos servem ao cadastro e à edição (nomes e regras iguais) e leem o formulário pelo contexto. */
function useControleDosCampos() {
  return useFormContext<EditarUsuarioForm>().control
}

function CampoNome() {
  const control = useControleDosCampos()
  return (
    <FormField
      control={control}
      name="nome"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Nome</FormLabel>
          <FormControl>
            <Input autoComplete="off" maxLength={80} placeholder="Nome completo" {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

function CampoLogin() {
  const control = useControleDosCampos()
  return (
    <FormField
      control={control}
      name="login"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Login</FormLabel>
          <FormControl>
            <Input
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={40}
              placeholder="ex.: ana.souza"
              {...field}
            />
          </FormControl>
          <FormDescription>{DICA_LOGIN}</FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

function CampoPapel({ desabilitado = false }: { desabilitado?: boolean }) {
  const control = useControleDosCampos()
  return (
    <FormField
      control={control}
      name="papel"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Papel</FormLabel>
          <Select name={field.name} value={field.value} disabled={desabilitado} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger ref={field.ref} onBlur={field.onBlur} className="w-full">
                <SelectValue placeholder="Escolha o papel" />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {PAPEIS.map((p) => (
                <SelectItem key={p} value={p}>
                  {ROTULO_PAPEL[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormDescription>
            {desabilitado
              ? 'Você não pode alterar o seu próprio papel.'
              : 'O administrador gerencia os usuários e vê os dados de todos; o vendedor vê só os próprios.'}
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

function RodapeDoDialogo({
  salvando,
  onFechar,
  textoSalvar,
}: {
  salvando: boolean
  onFechar: () => void
  textoSalvar: string
}) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>
        Cancelar
      </Button>
      <BotaoEnviar enviando={salvando} textoEnviando="Salvando…">
        {textoSalvar}
      </BotaoEnviar>
    </DialogFooter>
  )
}
