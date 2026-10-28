/** Regras puras da foto (produto e venda): JPG, PNG ou WEBP com até 4 MB. */
export const FOTO_TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type TipoFoto = (typeof FOTO_TIPOS_ACEITOS)[number];
export const FOTO_TAMANHO_MAXIMO = 4 * 1024 * 1024;

export const EXTENSAO_POR_TIPO: Record<TipoFoto, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const MENSAGENS_FOTO = {
  obrigatoria: 'Escolha uma foto do produto',
  tipo: 'Escolha uma imagem JPG, PNG ou WEBP',
  tamanho: 'A foto deve ter no máximo 4 MB',
} as const;

/** Descobre o tipo real pelo conteúdo (assinatura do arquivo), sem confiar no nome ou no cabeçalho. */
export function detectarTipoImagem(conteudo: Uint8Array): TipoFoto | null {
  const b = conteudo;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return 'image/png';
  }
  const ascii = (inicio: number, fim: number) => String.fromCharCode(...b.subarray(inicio, fim));
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export interface ArquivoRecebido {
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/** Mensagem de erro da foto, ou null se estiver válida. */
export function validarFoto(arquivo: ArquivoRecebido): string | null {
  if (!(FOTO_TIPOS_ACEITOS as readonly string[]).includes(arquivo.mimetype)) {
    return MENSAGENS_FOTO.tipo;
  }
  if (arquivo.size > FOTO_TAMANHO_MAXIMO) return MENSAGENS_FOTO.tamanho;
  if (!detectarTipoImagem(arquivo.buffer)) return MENSAGENS_FOTO.tipo;
  return null;
}
