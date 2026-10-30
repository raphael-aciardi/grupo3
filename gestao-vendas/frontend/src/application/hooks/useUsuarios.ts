import { useCallback } from 'react'
import type { EditarUsuarioDados, FiltroUsuarios, Id, NovoUsuarioDados, Usuario } from '@/domain'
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
  const criar = useCallback((dados: NovoUsuarioDados) => criarUsuario(repos, dados), [repos])
  const editar = useCallback((id: Id, dados: EditarUsuarioDados) => editarUsuario(repos, id, dados), [repos])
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
  const operacao = useCallback((id: Id, novaSenha: string) => redefinirSenhaDoUsuario(repos, id, novaSenha), [repos])
  const { executar, executando } = useAcao(operacao)
  return { redefinir: executar, redefinindo: executando }
}
