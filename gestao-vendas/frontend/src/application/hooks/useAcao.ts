import { useCallback, useState } from 'react'
import { NaoAutenticadoError, TrocaDeSenhaObrigatoriaError } from '@/domain'
import { useAuth } from '../auth/authContext'

export interface Acao<A extends unknown[], R> {
  executar: (...args: A) => Promise<R>
  executando: boolean
}

/**
 * Envolve uma operação que altera dados: expõe `executando` para desabilitar botões
 * e repassa os erros (ValidacaoError etc.) para o formulário tratar.
 * Um 401 encerra a sessão e um 403 de senha provisória leva à troca de senha, antes de repassar o erro.
 */
export function useAcao<A extends unknown[], R>(operacao: (...args: A) => Promise<R>): Acao<A, R> {
  const { sessaoExpirada, exigirTrocaDeSenha } = useAuth()
  const [executando, setExecutando] = useState(false)

  const executar = useCallback(
    async (...args: A) => {
      setExecutando(true)
      try {
        return await operacao(...args)
      } catch (erro) {
        if (erro instanceof NaoAutenticadoError) sessaoExpirada()
        if (erro instanceof TrocaDeSenhaObrigatoriaError) exigirTrocaDeSenha()
        throw erro
      } finally {
        setExecutando(false)
      }
    },
    [operacao, sessaoExpirada, exigirTrocaDeSenha],
  )

  return { executar, executando }
}
