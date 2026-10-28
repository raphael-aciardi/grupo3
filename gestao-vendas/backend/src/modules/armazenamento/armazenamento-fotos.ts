import type { FotoEnviada } from '../../common/upload/multipart';

/** Token de injeção da implementação de armazenamento de fotos. */
export const ARMAZENAMENTO_FOTOS = Symbol('ARMAZENAMENTO_FOTOS');

export type PastaFotos = 'produtos' | 'vendas';

/**
 * Porta de armazenamento das fotos. O banco guarda só a URL devolvida por `salvar`.
 * O nome do arquivo é sempre gerado pelo sistema (UUID), nunca o nome original.
 */
export interface ArmazenamentoFotos {
  salvar(foto: FotoEnviada, pasta: PastaFotos): Promise<string>;
  /** Apaga a foto da URL informada. URLs que não são deste armazenamento são ignoradas. */
  remover(url: string): Promise<void>;
}
