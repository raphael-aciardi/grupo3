import { useCallback } from 'react'
import type { EditarUsuarioDados, FiltroUsuarios, Id, NovoUsuarioDados, Usuario } from '@/domain'
import { useAuth } from '../auth/authContext'
import { useRepositorios } from '../di/repositoriosContext'
import {
  criarUsuario,
  desativarUsuario,
  editarUsuario,
  listarUsuarios,
  reativarUsuario,
  redefinirSenhaDoUsuario,
} from '../use-cases/usuarios'
import { useAcao } from './useAcao'
import { useRecurso } from './useRecurso'

/** Lista de usuários (só o admin; para o vendedor a API responde 403). */
export function useUsuarios(filtro: FiltroUsuarios = {}) {
  const repos = useRepositorios()
  const { busca, papel, ativo } = filtro
  const carregar = useCallback(() => listarUsuarios(repos, { busca, papel, ativo }), [repos, busca, papel, ativo])
  return useRecurso(carregar)
}

/** Cadastra e edita usuários; erros de campo da API chegam como ValidacaoError. */
export function useSalvarUsuario() {
  const repos = useRepositorios()
  const { usuario: logado, atualizarUsuario } = useAuth()
  const idLogado = logado?.id
  const criar = useCallback((dados: NovoUsuarioDados) => criarUsuario(repos, dados), [repos])
  const editar = useCallback(
    async (id: Id, dados: EditarUsuarioDados) => {
      const atualizado = await editarUsuario(repos, id, dados)
      // Editou a própria conta: o menu do usuário mostra o novo nome sem recarregar.
      if (atualizado.id === idLogado) atualizarUsuario(atualizado)
      return atualizado
    },
    [repos, idLogado, atualizarUsuario],
  )
  const acaoCriar = useAcao(criar)
  const acaoEditar = useAcao(editar)
  return {
    criar: acaoCriar.executar,
    editar: acaoEditar.executar,
    salvando: acaoCriar.executando || acaoEditar.executando,
  }
}

export function useAlterarSituacaoUsuario() {
  const repos = useRepositorios()
  const desativar = useCallback((id: Id) => desativarUsuario(repos, id), [repos])
  const reativar = useCallback((usuario: Usuario) => reativarUsuario(repos, usuario), [repos])
  const acaoDesativar = useAcao(desativar)
  const acaoReativar = useAcao(reativar)
  return {
    desativar: acaoDesativar.executar,
    reativar: acaoReativar.executar,
    executando: acaoDesativar.executando || acaoReativar.executando,
  }
}

export function useRedefinirSenha() {
  const repos = useRepositorios()
  const { usuario: logado, sessaoExpirada } = useAuth()
  const idLogado = logado?.id
  const operacao = useCallback(
    async (id: Id, novaSenha: string) => {
      await redefinirSenhaDoUsuario(repos, id, novaSenha)
      // A API encerra as sessões do usuário: redefinir a própria senha derruba esta também.
      if (id === idLogado) sessaoExpirada()
    },
    [repos, idLogado, sessaoExpirada],
  )
  const { executar, executando } = useAcao(operacao)
  return { redefinir: executar, redefinindo: executando }
}
