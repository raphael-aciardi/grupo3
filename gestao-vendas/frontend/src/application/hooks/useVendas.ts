import { useCallback } from 'react'
import type { Comissao, FiltroVendas, Id, Periodo, VendaDetalhada, VendaFormDados } from '@/domain'
import { useRepositorios } from '../di/repositoriosContext'
import {
  atualizarVenda,
  consultarHistorico,
  excluirVenda,
  exportarDados,
  marcarComissaoPendente,
  marcarComissaoRecebida,
  obterResumo,
  obterVenda,
  registrarVenda,
  ultimasVendas,
} from '../use-cases/vendas'
import { useAcao } from './useAcao'
import { useRecurso } from './useRecurso'

export function useRegistrarVenda() {
  const repos = useRepositorios()
  const operacao = useCallback((dados: VendaFormDados) => registrarVenda(repos, dados), [repos])
  const { executar, executando } = useAcao(operacao)
  return { registrar: executar, registrando: executando }
}

export function useAtualizarVenda() {
  const repos = useRepositorios()
  const operacao = useCallback(
    (atual: VendaDetalhada, dados: VendaFormDados) => atualizarVenda(repos, atual, dados),
    [repos],
  )
  const { executar, executando } = useAcao(operacao)
  return { atualizar: executar, atualizando: executando }
}

export function useExcluirVenda() {
  const repos = useRepositorios()
  const operacao = useCallback((id: Id) => excluirVenda(repos, id), [repos])
  const { executar, executando } = useAcao(operacao)
  return { excluir: executar, excluindo: executando }
}

export function useVenda(id: Id) {
  const repos = useRepositorios()
  const carregar = useCallback(() => obterVenda(repos, id), [repos, id])
  return useRecurso(carregar)
}

export function useHistorico(filtro: FiltroVendas) {
  const repos = useRepositorios()
  const { de, ate, produto, fornecedor, status, usuario } = filtro
  const carregar = useCallback(
    () => consultarHistorico(repos, { de, ate, produto, fornecedor, status, usuario }),
    [repos, de, ate, produto, fornecedor, status, usuario],
  )
  return useRecurso(carregar)
}

export function useUltimasVendas(limite = 5) {
  const repos = useRepositorios()
  const carregar = useCallback(() => ultimasVendas(repos, limite), [repos, limite])
  return useRecurso(carregar)
}

export function useResumo(periodo: Periodo) {
  const repos = useRepositorios()
  const { de, ate, usuario } = periodo
  const carregar = useCallback(() => obterResumo(repos, { de, ate, usuario }), [repos, de, ate, usuario])
  return useRecurso(carregar)
}

export function useMarcarComissao() {
  const repos = useRepositorios()
  const recebida = useCallback(
    (comissao: Comissao, dataRecebimento: string) => marcarComissaoRecebida(repos, comissao, dataRecebimento),
    [repos],
  )
  const pendente = useCallback((comissao: Comissao) => marcarComissaoPendente(repos, comissao), [repos])
  const acaoRecebida = useAcao(recebida)
  const acaoPendente = useAcao(pendente)
  return {
    marcarRecebida: acaoRecebida.executar,
    marcarPendente: acaoPendente.executar,
    executando: acaoRecebida.executando || acaoPendente.executando,
  }
}

export function useExportarDados() {
  const repos = useRepositorios()
  const operacao = useCallback(() => exportarDados(repos), [repos])
  const { executar, executando } = useAcao(operacao)
  return { exportar: executar, exportando: executando }
}
