import type { Id } from './usuario'

export const STATUS_COMISSAO = ['PENDENTE', 'RECEBIDA'] as const
export type StatusComissao = (typeof STATUS_COMISSAO)[number]

export interface Comissao {
  id: Id
  vendaId: Id
  /** Cópia do percentual do produto na data da venda. */
  percentual: number
  valor: number
  status: StatusComissao
  /** Data ISO (AAAA-MM-DD); presente só quando RECEBIDA. */
  dataRecebimento?: string
}

export interface AlteracaoStatusComissao {
  status: StatusComissao
  dataRecebimento?: string
}
