export const FOTO_TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp'] as const
export const FOTO_TAMANHO_MAXIMO = 4 * 1024 * 1024 // 4 MB (abaixo do limite de 4,5 MB por requisição da Vercel)

export interface ArquivoFoto {
  type: string
  size: number
}

/** Mensagem de erro da foto, ou null se estiver válida. */
export function validarFoto(arquivo: ArquivoFoto): string | null {
  if (!(FOTO_TIPOS_ACEITOS as readonly string[]).includes(arquivo.type)) {
    return 'Escolha uma imagem JPG, PNG ou WEBP'
  }
  if (arquivo.size > FOTO_TAMANHO_MAXIMO) {
    return 'A foto deve ter no máximo 4 MB'
  }
  return null
}
