import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { NaoAutenticadoError, mensagemDoErro, type Usuario } from '@/domain'
import { useRepositorios } from '../di/repositoriosContext'
import { AuthContext, type AuthContextValue, type MotivoSaida } from './authContext'

type EstadoRestauracao = { status: 'restaurando' } | { status: 'pronto' } | { status: 'erro'; mensagem: string }

export function AuthProvider({ children }: { children: ReactNode }) {
  const { auth } = useRepositorios()
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [restauracao, setRestauracao] = useState<EstadoRestauracao>({ status: 'restaurando' })
  const [tentativa, setTentativa] = useState(0)
  const [motivoSaida, setMotivoSaida] = useState<MotivoSaida>(null)

  // Ao abrir o app, a sessão é só o cookie da API: GET /usuario devolve quem está logado.
  useEffect(() => {
    let ativo = true
    auth.obterSessao().then(
      (u) => {
        if (!ativo) return
        setUsuario(u)
        setRestauracao({ status: 'pronto' })
      },
      (erro: unknown) => {
        if (!ativo) return
        // Sem sessão é o caso normal de quem ainda não entrou; só falha de rede/servidor é erro.
        setRestauracao(
          erro instanceof NaoAutenticadoError ? { status: 'pronto' } : { status: 'erro', mensagem: mensagemDoErro(erro) },
        )
      },
    )
    return () => {
      ativo = false
    }
  }, [auth, tentativa])

  const tentarRestaurarDeNovo = useCallback(() => {
    setRestauracao({ status: 'restaurando' })
    setTentativa((t) => t + 1)
  }, [])

  const entrar = useCallback(
    async (login: string, senha: string) => {
      const u = await auth.login(login, senha)
      setUsuario(u)
      setMotivoSaida(null)
      return u
    },
    [auth],
  )

  const sair = useCallback(async () => {
    try {
      await auth.logout()
    } finally {
      auth.esquecerSessao()
      setUsuario(null)
      setMotivoSaida('logout')
    }
  }, [auth])

  const sessaoExpirada = useCallback(() => {
    auth.esquecerSessao()
    setUsuario(null)
    setMotivoSaida('expirada')
  }, [auth])

  const exigirTrocaDeSenha = useCallback(() => {
    setUsuario((atual) => (atual && !atual.deveTrocarSenha ? { ...atual, deveTrocarSenha: true } : atual))
  }, [])

  const senhaTrocada = useCallback(() => {
    setUsuario((atual) => (atual?.deveTrocarSenha ? { ...atual, deveTrocarSenha: false } : atual))
  }, [])

  const valor = useMemo<AuthContextValue>(
    () => ({
      usuario,
      autenticado: usuario !== null,
      restaurando: restauracao.status === 'restaurando',
      erroRestauracao: restauracao.status === 'erro' ? restauracao.mensagem : null,
      tentarRestaurarDeNovo,
      motivoSaida,
      entrar,
      sair,
      sessaoExpirada,
      exigirTrocaDeSenha,
      senhaTrocada,
      atualizarUsuario: setUsuario,
    }),
    [
      usuario,
      restauracao,
      tentarRestaurarDeNovo,
      motivoSaida,
      entrar,
      sair,
      sessaoExpirada,
      exigirTrocaDeSenha,
      senhaTrocada,
    ],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
