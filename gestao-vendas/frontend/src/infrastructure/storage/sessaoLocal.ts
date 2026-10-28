import type { Usuario } from '@/domain'

/**
 * Lembra o usuário logado só para a interface (nome no cabeçalho, guarda de rotas).
 * Quem garante a sessão é o cookie do servidor: qualquer 401 apaga este registro.
 */
const CHAVE = 'gestao-vendas.usuario'

function ehUsuario(valor: unknown): valor is Usuario {
  if (typeof valor !== 'object' || valor === null) return false
  const v = valor as Record<string, unknown>
  return typeof v.id === 'number' && typeof v.nome === 'string' && (v.login === undefined || typeof v.login === 'string')
}

export const sessaoLocal = {
  carregar(): Usuario | null {
    try {
      const bruto = localStorage.getItem(CHAVE)
      if (!bruto) return null
      const valor: unknown = JSON.parse(bruto)
      return ehUsuario(valor) ? valor : null
    } catch {
      return null
    }
  },
  salvar(usuario: Usuario): void {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(usuario))
    } catch {
      // armazenamento indisponível (modo privado): a sessão segue só em memória
    }
  },
  limpar(): void {
    try {
      localStorage.removeItem(CHAVE)
    } catch {
      // ignora
    }
  },
}
