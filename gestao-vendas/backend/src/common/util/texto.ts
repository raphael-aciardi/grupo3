/** Minúsculas e sem acentos, para comparar textos como o front (localeCompare base). */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').trim().toLocaleLowerCase('pt-BR');
}

/** Compara sem diferenciar maiúsculas nem acentos. */
export function mesmoTexto(a: string, b: string): boolean {
  return normalizarTexto(a) === normalizarTexto(b);
}

/** `texto` contém `termo`, sem diferenciar maiúsculas nem acentos. */
export function contemTexto(texto: string, termo: string): boolean {
  return normalizarTexto(texto).includes(normalizarTexto(termo));
}
