import type { Id } from './usuario'

export interface Periodo {
  de?: string
  ate?: string
  /** Id do vendedor; só vale para o admin. */
  usuario?: Id
}

export interface Resumo {
  totalPendente: number
  totalRecebido: number
  totalVendido: number
  quantidadeVendas: number
}
