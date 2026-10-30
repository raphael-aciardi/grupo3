import { useCallback, useEffect, useState } from 'react'
import { NaoAutenticadoError, TrocaDeSenhaObrigatoriaError, mensagemDoErro } from '@/domain'
import { useAuth } from '../auth/authContext'

export type EstadoRecurso<T> =
  | { status: 'carregando'; dados?: T; erro?: undefined }
  | { status: 'sucesso'; dados: T; erro?: undefined }
  | { status: 'erro'; dados?: T; erro: string }

export type Recurso<T> = EstadoRecurso<T> & { recarregar: () => void }

/**
 * Carrega dados assíncronos com estados de carregando/sucesso/erro.
 * `carregar` deve ser estável (useCallback); muda de identidade = recarrega.
 * Um 401 encerra a sessão e o guarda de rotas leva ao login; um 403 de senha provisória leva à troca de senha.
 */
export function useRecurso<T>(carregar: () => Promise<T>): Recurso<T> {
  const { sessaoExpirada, exigirTrocaDeSenha } = useAuth()
  const [estado, setEstado] = useState<EstadoRecurso<T>>({ status: 'carregando' })
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let ativo = true
    setEstado((anterior) => ({ status: 'carregando', dados: anterior.dados }))
    carregar().then(
      (dados) => {
        if (ativo) setEstado({ status: 'sucesso', dados })
      },
      (erro: unknown) => {
        if (!ativo) return
        if (erro instanceof NaoAutenticadoError) sessaoExpirada()
        if (erro instanceof TrocaDeSenhaObrigatoriaError) exigirTrocaDeSenha()
        setEstado({ status: 'erro', erro: mensagemDoErro(erro) })
      },
    )
    return () => {
      ativo = false
    }
  }, [carregar, versao, sessaoExpirada, exigirTrocaDeSenha])

  const recarregar = useCallback(() => setVersao((v) => v + 1), [])
  return { ...estado, recarregar }
}
