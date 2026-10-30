import type { Repositorios } from '@/domain'
import {
  SENHA_EXEMPLO,
  USUARIO_EXEMPLO,
  VENDEDORA_EXEMPLO,
  createHttpRepositorios,
  createMockRepositorios,
} from '@/infrastructure'

/**
 * Composição: o único lugar que escolhe a implementação das portas.
 *   VITE_USE_MOCK=true  -> dados em memória (sem back-end)
 *   VITE_USE_MOCK=false -> API REST do NestJS em VITE_API_BASE_URL (padrão /api)
 * Sem a variável (ex.: .env não copiado), usa o mock em desenvolvimento e a API em produção.
 */
const flagMock = import.meta.env.VITE_USE_MOCK
export const usarMock = flagMock === undefined || flagMock === '' ? import.meta.env.DEV : flagMock === 'true'

export function criarRepositorios(): Repositorios {
  if (usarMock) {
    return createMockRepositorios({ latenciaMs: import.meta.env.MODE === 'test' ? 0 : 350 })
  }
  return createHttpRepositorios({ baseUrl: import.meta.env.VITE_API_BASE_URL || '/api' })
}

export const dicaLogin = usarMock
  ? `Modo demonstração (dados em memória): entre com "${USUARIO_EXEMPLO.login}" (administrador) ou "${VENDEDORA_EXEMPLO.login}" (vendedora) e a senha ${SENHA_EXEMPLO}.`
  : undefined
