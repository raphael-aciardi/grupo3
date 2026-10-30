import { useCallback, useState } from 'react'
import type { Preferencias } from '@/domain'
import { useAuth } from '../auth/authContext'
import { useRepositorios } from '../di/repositoriosContext'
import { useAcao } from './useAcao'

/** Login e senha: o formulário trata CredenciaisInvalidasError e ValidacaoError. */
export function useLogin() {
  const { entrar } = useAuth()
  const [executando, setExecutando] = useState(false)
  const executar = useCallback(
    async (login: string, senha: string) => {
      setExecutando(true)
      try {
        return await entrar(login, senha)
      } finally {
        setExecutando(false)
      }
    },
    [entrar],
  )
  return { entrar: executar, executando }
}

export function useLogout() {
  const { sair } = useAuth()
  return sair
}

/** Troca a senha; se era provisória, libera o resto do app. */
export function useAlterarSenha() {
  const repos = useRepositorios()
  const { senhaTrocada } = useAuth()
  const operacao = useCallback(
    async (senhaAtual: string, novaSenha: string) => {
      await repos.auth.alterarSenha(senhaAtual, novaSenha)
      senhaTrocada()
    },
    [repos, senhaTrocada],
  )
  const { executar, executando } = useAcao(operacao)
  return { alterarSenha: executar, executando }
}

export function useAtualizarPerfil() {
  const repos = useRepositorios()
  const { atualizarUsuario } = useAuth()
  const operacao = useCallback(
    async (nome: string) => {
      const usuario = await repos.auth.atualizarPerfil(nome)
      atualizarUsuario(usuario)
      return usuario
    },
    [repos, atualizarUsuario],
  )
  const { executar, executando } = useAcao(operacao)
  return { salvarPerfil: executar, salvando: executando }
}

/** Preferências de notificação guardadas neste navegador. */
export function usePreferencias() {
  const { preferencias: repo } = useRepositorios()
  const [preferencias, setPreferencias] = useState<Preferencias>(() => repo.carregar())
  const alterar = useCallback(
    (parcial: Partial<Preferencias>) => {
      setPreferencias((atual) => {
        const proximas = { ...atual, ...parcial }
        repo.salvar(proximas)
        return proximas
      })
    },
    [repo],
  )
  return { preferencias, alterar }
}
