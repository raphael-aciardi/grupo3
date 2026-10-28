/**
 * Destino do botão "Voltar": a tela de origem enviada no state da navegação
 * (com filtros e página), desde que seja uma rota interna.
 */
export function voltarPara(state: unknown, padrao: string): string {
  if (typeof state === 'object' && state !== null && 'voltarPara' in state && typeof state.voltarPara === 'string') {
    const destino = state.voltarPara
    return destino.startsWith('/') && !destino.startsWith('//') ? destino : padrao
  }
  return padrao
}
