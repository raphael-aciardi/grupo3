import { KeyRound, Pencil, Plus, Search, SearchX, UserCheck, UserPlus, UserX, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useAlterarSituacaoUsuario, useAuth, useUsuarios } from '@/application'
import {
  PAPEIS,
  ROTULO_PAPEL,
  ehAdmin,
  mensagemDoErro,
  paginar,
  type FiltroUsuarios,
  type Usuario,
} from '@/domain'
import { ConfirmarAcaoDialog } from '@/presentation/components/ConfirmarAcaoDialog'
import { EstadoErro, EstadoVazio, ListaCarregando } from '@/presentation/components/EstadosDaTela'
import { Paginacao } from '@/presentation/components/Paginacao'
import { Alert, AlertDescription } from '@/presentation/components/ui/alert'
import { Badge } from '@/presentation/components/ui/badge'
import { Button } from '@/presentation/components/ui/button'
import { Input } from '@/presentation/components/ui/input'
import { Label } from '@/presentation/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/presentation/components/ui/table'
import { RedefinirSenhaDialog } from '@/presentation/forms/RedefinirSenhaDialog'
import { UsuarioFormDialog, type AlvoDoFormulario } from '@/presentation/forms/UsuarioFormDialog'
import { useValorAtrasado } from '@/presentation/hooks/useValorAtrasado'
import { formatarData } from '@/presentation/lib/format'
import { cn } from '@/presentation/lib/utils'

const TODOS = 'todos'
const ATIVOS = 'ativos'
const DESATIVADOS = 'desativados'

/**
 * Gestão de usuários (RF13, RF14): só para o administrador. O vendedor que chegar aqui
 * pela URL vê um aviso e nenhuma chamada à API é feita (ela responderia 403).
 */
export function UsuariosPanel() {
  const { usuario } = useAuth()
  if (!usuario || !ehAdmin(usuario)) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Acesso restrito ao administrador.</AlertDescription>
      </Alert>
    )
  }
  return <PainelDoAdmin idLogado={usuario.id} />
}

function PainelDoAdmin({ idLogado }: { idLogado: number }) {
  const [busca, setBusca] = useState('')
  const [papel, setPapel] = useState<string>(TODOS)
  const [situacao, setSituacao] = useState<string>(TODOS)
  const [pagina, setPagina] = useState(1)
  const [formulario, setFormulario] = useState<AlvoDoFormulario>(null)
  const [paraRedefinir, setParaRedefinir] = useState<Usuario | null>(null)
  const [paraDesativar, setParaDesativar] = useState<Usuario | null>(null)
  const [paraReativar, setParaReativar] = useState<Usuario | null>(null)

  const buscaAtrasada = useValorAtrasado(busca.trim())
  const filtro: FiltroUsuarios = {
    busca: buscaAtrasada || undefined,
    papel: PAPEIS.find((p) => p === papel),
    ativo: situacao === ATIVOS ? true : situacao === DESATIVADOS ? false : undefined,
  }
  const temFiltro = busca.trim() !== '' || papel !== TODOS || situacao !== TODOS
  const lista = useUsuarios(filtro)
  const { desativar, reativar } = useAlterarSituacaoUsuario()

  const paginaAtual = paginar(lista.dados ?? [], pagina)

  function limparFiltros() {
    setBusca('')
    setPapel(TODOS)
    setSituacao(TODOS)
    setPagina(1)
  }

  async function confirmarDesativar() {
    if (!paraDesativar) return
    try {
      await desativar(paraDesativar.id)
      toast.success(`${paraDesativar.nome} foi desativado.`)
      lista.recarregar()
    } catch (erro) {
      toast.error(mensagemDoErro(erro))
      throw erro
    }
  }

  async function confirmarReativar() {
    if (!paraReativar) return
    try {
      await reativar(paraReativar)
      toast.success(`${paraReativar.nome} foi reativado.`)
      lista.recarregar()
    } catch (erro) {
      toast.error(mensagemDoErro(erro))
      throw erro
    }
  }

  const acoes = {
    idLogado,
    onEditar: (u: Usuario) => setFormulario(u),
    onRedefinir: setParaRedefinir,
    onDesativar: setParaDesativar,
    onReativar: setParaReativar,
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Cadastre quem usa o sistema e defina o papel de cada um. Os dados de quem for desativado continuam salvos.
        </p>
        <Button className="w-full shrink-0 sm:w-auto" onClick={() => setFormulario('novo')}>
          <Plus aria-hidden="true" />
          Novo usuário
        </Button>
      </div>

      <div
        role="search"
        aria-label="Filtrar usuários"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_11rem_11rem]"
      >
        <div className="relative sm:col-span-2 xl:col-span-1">
          <Label htmlFor="busca-usuario" className="sr-only">
            Buscar usuário
          </Label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="busca-usuario"
            type="search"
            placeholder="Buscar por nome ou login..."
            className="pl-9"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value)
              setPagina(1)
            }}
          />
        </div>
        <div>
          <Label htmlFor="filtro-papel" className="sr-only">
            Papel
          </Label>
          <Select
            value={papel}
            onValueChange={(v) => {
              setPapel(v)
              setPagina(1)
            }}
          >
            <SelectTrigger id="filtro-papel" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Papel: todos</SelectItem>
              {PAPEIS.map((p) => (
                <SelectItem key={p} value={p}>
                  {ROTULO_PAPEL[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="filtro-situacao" className="sr-only">
            Situação
          </Label>
          <Select
            value={situacao}
            onValueChange={(v) => {
              setSituacao(v)
              setPagina(1)
            }}
          >
            <SelectTrigger id="filtro-situacao" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Situação: todas</SelectItem>
              <SelectItem value={ATIVOS}>Ativos</SelectItem>
              <SelectItem value={DESATIVADOS}>Desativados</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div aria-busy={lista.status === 'carregando'}>
        {lista.status === 'carregando' && !lista.dados ? (
          <ListaCarregando linhas={4} rotulo="Carregando usuários" />
        ) : lista.status === 'erro' ? (
          <EstadoErro mensagem={lista.erro} onTentarNovamente={lista.recarregar} />
        ) : paginaAtual.total === 0 ? (
          temFiltro ? (
            <EstadoVazio
              icone={SearchX}
              titulo="Nenhum usuário encontrado"
              descricao="Tente outro nome ou login, ou mude os filtros."
              acao={
                <Button variant="outline" onClick={limparFiltros}>
                  Limpar filtros
                </Button>
              }
            />
          ) : (
            <EstadoVazio
              icone={Users}
              titulo="Nenhum usuário cadastrado"
              descricao="Cadastre o primeiro usuário para dar acesso ao sistema."
              acao={
                <Button onClick={() => setFormulario('novo')}>
                  <UserPlus aria-hidden="true" />
                  Novo usuário
                </Button>
              }
            />
          )
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-lg border xl:block">
              <Table>
                <caption className="sr-only">Usuários cadastrados</caption>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">Nome</TableHead>
                    <TableHead scope="col">Login</TableHead>
                    <TableHead scope="col">Papel</TableHead>
                    <TableHead scope="col">Situação</TableHead>
                    <TableHead scope="col" className="hidden 2xl:table-cell">
                      Desde
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Ações
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginaAtual.itens.map((u) => (
                    <TableRow key={u.id} className={cn(!u.ativo && 'text-muted-foreground')}>
                      <TableCell className="max-w-56 truncate font-medium">
                        {u.nome}
                        {u.id === idLogado ? (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">(você)</span>
                        ) : null}
                      </TableCell>
                      <TableCell>{u.login}</TableCell>
                      <TableCell>{ROTULO_PAPEL[u.papel]}</TableCell>
                      <TableCell>
                        <SituacaoDoUsuario usuario={u} />
                      </TableCell>
                      <TableCell className="hidden tabular-nums 2xl:table-cell">{formatarData(u.criadoEm.slice(0, 10))}</TableCell>
                      <TableCell>
                        <AcoesDoUsuario usuario={u} {...acoes} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y rounded-lg border xl:hidden" aria-label="Usuários cadastrados">
              {paginaAtual.itens.map((u) => (
                <li key={u.id} className="space-y-2 px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {u.nome}
                        {u.id === idLogado ? (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">(você)</span>
                        ) : null}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {u.login} · {ROTULO_PAPEL[u.papel]}
                      </p>
                    </div>
                    <SituacaoDoUsuario usuario={u} />
                  </div>
                  <AcoesDoUsuario usuario={u} {...acoes} />
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {paginaAtual.total} {paginaAtual.total === 1 ? 'usuário' : 'usuários'}
              </p>
              {paginaAtual.totalPaginas > 1 ? (
                <Paginacao
                  pagina={paginaAtual.pagina}
                  totalPaginas={paginaAtual.totalPaginas}
                  onPaginaChange={setPagina}
                  rotulo="usuários"
                />
              ) : null}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Você não pode desativar nem rebaixar a própria conta; peça a outro administrador.
            </p>
          </>
        )}
      </div>

      <UsuarioFormDialog
        alvo={formulario}
        idLogado={idLogado}
        onFechar={() => setFormulario(null)}
        onSalvo={lista.recarregar}
      />
      <RedefinirSenhaDialog
        usuario={paraRedefinir}
        onFechar={() => setParaRedefinir(null)}
        onRedefinida={lista.recarregar}
      />

      <ConfirmarAcaoDialog
        aberto={paraDesativar !== null}
        onAbertoChange={(aberto) => !aberto && setParaDesativar(null)}
        titulo="Desativar usuário?"
        descricao={
          <>
            <strong className="text-foreground">{paraDesativar?.nome}</strong> perde o acesso agora. Os produtos e as
            vendas dessa pessoa continuam salvos e visíveis para você. Dá para reativar depois.
          </>
        }
        textoConfirmar="Desativar"
        destrutivo
        onConfirmar={confirmarDesativar}
      />
      <ConfirmarAcaoDialog
        aberto={paraReativar !== null}
        onAbertoChange={(aberto) => !aberto && setParaReativar(null)}
        titulo="Reativar usuário?"
        descricao={
          <>
            <strong className="text-foreground">{paraReativar?.nome}</strong> volta a poder entrar no sistema com o
            login e a senha de antes.
          </>
        }
        textoConfirmar="Reativar"
        onConfirmar={confirmarReativar}
      />
    </div>
  )
}

/** Texto e cor juntos: a situação nunca depende só da cor. */
function SituacaoDoUsuario({ usuario }: { usuario: Usuario }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge
        variant="outline"
        className={cn(
          'font-semibold',
          usuario.ativo
            ? 'border-success/25 bg-success-muted text-success'
            : 'border-border bg-muted text-muted-foreground',
        )}
      >
        {usuario.ativo ? 'Ativo' : 'Desativado'}
      </Badge>
      {usuario.ativo && usuario.deveTrocarSenha ? (
        <Badge variant="outline" className="border-warning/25 bg-warning-muted font-semibold text-warning">
          Senha provisória
        </Badge>
      ) : null}
    </div>
  )
}

interface AcoesProps {
  usuario: Usuario
  idLogado: number
  onEditar: (u: Usuario) => void
  onRedefinir: (u: Usuario) => void
  onDesativar: (u: Usuario) => void
  onReativar: (u: Usuario) => void
}

function AcoesDoUsuario({ usuario, idLogado, onEditar, onRedefinir, onDesativar, onReativar }: AcoesProps) {
  const proprio = usuario.id === idLogado
  const botao = 'size-9 xl:size-8'
  return (
    <div className="flex items-center gap-2 xl:justify-end">
      <Button
        variant="outline"
        size="icon-sm"
        className={cn(botao, 'text-primary')}
        onClick={() => onEditar(usuario)}
        aria-label={`Editar ${usuario.nome}`}
        title="Editar"
      >
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        variant="outline"
        size="icon-sm"
        className={botao}
        onClick={() => onRedefinir(usuario)}
        aria-label={`Redefinir senha de ${usuario.nome}`}
        title="Redefinir senha"
      >
        <KeyRound aria-hidden="true" />
      </Button>
      {usuario.ativo ? (
        <Button
          variant="outline"
          size="icon-sm"
          className={cn(
            botao,
            'border-destructive/20 bg-destructive-muted text-destructive hover:bg-destructive/15 hover:text-destructive',
          )}
          onClick={() => onDesativar(usuario)}
          disabled={proprio}
          aria-label={
            proprio
              ? `Desativar ${usuario.nome} (indisponível: você não pode desativar a própria conta)`
              : `Desativar ${usuario.nome}`
          }
          title={proprio ? 'Você não pode desativar a própria conta' : 'Desativar'}
        >
          <UserX aria-hidden="true" />
        </Button>
      ) : (
        <Button
          variant="outline"
          size="icon-sm"
          className={botao}
          onClick={() => onReativar(usuario)}
          aria-label={`Reativar ${usuario.nome}`}
          title="Reativar"
        >
          <UserCheck aria-hidden="true" />
        </Button>
      )}
    </div>
  )
}
