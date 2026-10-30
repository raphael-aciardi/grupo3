import { useUsuarios } from '@/application'
import type { Id } from '@/domain'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/components/ui/select'
import { cn } from '@/presentation/lib/utils'

/** O Select do Radix não aceita item com valor vazio; "todos" representa o filtro ausente. */
const TODOS = 'todos'

interface SeletorVendedorProps {
  id: string
  /** Id do vendedor escolhido; `undefined` = todos. */
  valor: Id | undefined
  onChange: (usuarioId: Id | undefined) => void
  className?: string
}

/**
 * Filtro "Vendedor" do administrador. Lista todos os usuários (também os desativados, porque os
 * dados deles continuam visíveis). Só deve ser exibido para o admin: a lista vem de GET /usuarios.
 */
export function SeletorVendedor({ id, valor, onChange, className }: SeletorVendedorProps) {
  const usuarios = useUsuarios()
  const opcoes = usuarios.dados ?? []

  return (
    <Select
      value={valor !== undefined ? String(valor) : TODOS}
      onValueChange={(v) => onChange(v === TODOS ? undefined : Number(v))}
      disabled={usuarios.status === 'carregando' && !usuarios.dados}
    >
      <SelectTrigger id={id} className={cn('w-full', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODOS}>Todos</SelectItem>
        {opcoes.map((u) => (
          <SelectItem key={u.id} value={String(u.id)}>
            {u.nome}
            {u.ativo ? '' : ' (desativado)'}
          </SelectItem>
        ))}
        {/* Enquanto a lista não chega, mantém o valor da URL visível em vez de mostrar um campo vazio. */}
        {valor !== undefined && !opcoes.some((u) => u.id === valor) ? (
          <SelectItem value={String(valor)}>Vendedor selecionado</SelectItem>
        ) : null}
      </SelectContent>
    </Select>
  )
}
