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

export const ROTA_LOGIN = '/login'
export const ROTA_TROCAR_SENHA = '/trocar-senha'

/**
 * Para onde ir depois do login ou da troca de senha: a tela que o guarda de rotas guardou
 * em `state.de` (rota interna), ou o Início.
 */
export function destinoSalvo(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'de' in state && typeof state.de === 'string') {
    const destino = state.de
    const interno = destino.startsWith('/') && !destino.startsWith('//')
    return interno && destino !== ROTA_LOGIN && destino !== ROTA_TROCAR_SENHA ? destino : '/'
  }
  return '/'
}
