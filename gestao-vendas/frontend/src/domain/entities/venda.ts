import type { Comissao, StatusComissao } from './comissao'
import type { Dono, Id } from './usuario'

export interface Venda {
  id: Id
  produtoId: Id
  /** Data ISO (AAAA-MM-DD). */
  dataVenda: string
  quantidade: number
  valorUnitario: number
  valorTotal: number
  comprador?: string
  observacao?: string
  /** Foto opcional anexada na venda. */
  fotoUrl?: string
}

/**
 * Venda como a API devolve na listagem: com nome, categoria e fornecedor do produto
 * e a comissão (1 para 1).
 */
export interface VendaDetalhada extends Venda {
  produtoNome: string
  produtoCategoria: string
  produtoFornecedor: string
  comissao: Comissao
  /** Vendedor dono da venda (o mesmo do produto). */
  dono: Dono
}

export interface DadosVenda {
  produtoId: Id
  dataVenda: string
  quantidade: number
  valorUnitario: number
  comprador?: string
  observacao?: string
  /** Status inicial da comissão (padrão PENDENTE). RECEBIDA usa a data da venda como recebimento. */
  statusComissao?: StatusComissao
}

export interface FiltroVendas {
  de?: string
  ate?: string
  produto?: Id
  fornecedor?: string
  status?: StatusComissao
  /** Id do vendedor; só vale para o admin (para o vendedor é sempre ele mesmo). */
  usuario?: Id
}
