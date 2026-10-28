import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ValidacaoError, mensagemDoErro } from '@/domain'

/**
 * Leva os erros da API para o formulário: cada erro de campo conhecido vai para o campo
 * certo (setError); o resto vira uma mensagem geral, que é devolvida para um aviso.
 * Devolve null quando todos os erros foram mostrados nos campos.
 */
export function aplicarErrosDoServidor<T extends FieldValues>(
  erro: unknown,
  setError: UseFormSetError<T>,
  camposDoFormulario: readonly Path<T>[],
): string | null {
  if (!(erro instanceof ValidacaoError)) return mensagemDoErro(erro)

  const naoMapeados: string[] = []
  let primeiro = true
  for (const [campo, mensagem] of Object.entries(erro.campos)) {
    const alvo = camposDoFormulario.find((c) => c === campo)
    if (alvo) {
      setError(alvo, { type: 'server', message: mensagem }, { shouldFocus: primeiro })
      primeiro = false
    } else {
      naoMapeados.push(mensagem)
    }
  }

  if (naoMapeados.length > 0) return naoMapeados.join(' ')
  if (Object.keys(erro.campos).length === 0) return erro.message
  return null
}
