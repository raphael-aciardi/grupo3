import type { Dono, Id } from './usuario'

export interface Produto {
  id: Id
  nome: string
  descricao?: string
  /** Categoria livre (ex.: "Informática", "Móveis"). */
  categoria: string
  /** Fornecedor ou marca (ex.: "Dell", "Logitech"). */
  fornecedor: string
  /** Preço de tabela, em reais (> 0). */
  preco: number
  /** Percentual de comissão (0 a 100). */
  percentualComissao: number
  fotoUrl: string
  ativo: boolean
  /** Usuário dono do produto (o admin vê os de todos). */
  dono: Dono
}

/** Dados enviados ao salvar um produto (a foto vai à parte, como arquivo). */
export interface DadosProduto {
  nome: string
  descricao?: string
  categoria: string
  fornecedor: string
  preco: number
  percentualComissao: number
}
