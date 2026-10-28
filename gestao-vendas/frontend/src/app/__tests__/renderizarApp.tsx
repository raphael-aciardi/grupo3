import { render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { Repositorios } from '@/domain'
import { baseExemplo, createMockRepositorios, SENHA_EXEMPLO, type MockConfig } from '@/infrastructure'
import { AppRoutes } from '@/presentation/routes/AppRoutes'
import { AppProviders } from '../AppProviders'

/** Data fixa para os dados de exemplo não dependerem do dia em que o teste roda. */
export const HOJE_DOS_TESTES = new Date(2026, 9, 25)

export function criarReposDeTeste(config: MockConfig = {}): Repositorios {
  return createMockRepositorios({ latenciaMs: 0, base: baseExemplo(HOJE_DOS_TESTES), ...config })
}

/** Monta a aplicação real (camadas ligadas pela composição) com o repositório em memória. */
export async function renderizarApp(rota: string, opcoes: { logado?: boolean; repos?: Repositorios } = {}) {
  const repos = opcoes.repos ?? criarReposDeTeste()
  if (opcoes.logado ?? true) await repos.auth.login(SENHA_EXEMPLO)
  const user = userEvent.setup()
  const resultado = render(
    <AppProviders repositorios={repos}>
      <MemoryRouter initialEntries={[rota]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>,
  )
  return { ...resultado, repos, user }
}

/** Intl usa espaço não separável depois de "R$". */
export const moeda = (texto: string) => new RegExp(`R\\$\\s${texto.replace(/[.]/g, '\\.')}`)

/** O Select do shadcn (Radix) abre uma lista de opções em vez de um <select> nativo. */
export async function escolherOpcao(user: UserEvent, campo: string, opcao: string | RegExp) {
  await user.click(screen.getByRole('combobox', { name: campo }))
  await user.click(await screen.findByRole('option', { name: opcao }))
}
