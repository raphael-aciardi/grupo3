import { useCallback } from 'react'
import type { Id, ProdutoFormDados } from '@/domain'
import { useRepositorios } from '../di/repositoriosContext'
import { desativarProduto, listarProdutos, obterProduto, salvarProduto } from '../use-cases/produtos'
import { useAcao } from './useAcao'
import { useRecurso } from './useRecurso'

export function useProdutos(opcoes: { somenteAtivos?: boolean } = {}) {
  const repos = useRepositorios()
  const somenteAtivos = opcoes.somenteAtivos ?? false
  const carregar = useCallback(() => listarProdutos(repos, { somenteAtivos }), [repos, somenteAtivos])
  return useRecurso(carregar)
}

export function useProduto(id: Id) {
  const repos = useRepositorios()
  const carregar = useCallback(() => obterProduto(repos, id), [repos, id])
  return useRecurso(carregar)
}

export function useSalvarProduto() {
  const repos = useRepositorios()
  const operacao = useCallback(
    (id: Id | undefined, dados: ProdutoFormDados) => salvarProduto(repos, id, dados),
    [repos],
  )
  const { executar, executando } = useAcao(operacao)
  return { salvar: executar, salvando: executando }
}

export function useDesativarProduto() {
  const repos = useRepositorios()
  const operacao = useCallback((id: Id) => desativarProduto(repos, id), [repos])
  const { executar, executando } = useAcao(operacao)
  return { desativar: executar, desativando: executando }
}
