import { render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { Repositorios } from '@/domain'
import {
  baseExemplo,
  createMockRepositorios,
  SENHA_EXEMPLO,
  USUARIO_EXEMPLO,
  VENDEDORA_EXEMPLO,
  type MockConfig,
} from '@/infrastructure'
import { AppRoutes } from '@/presentation/routes/AppRoutes'
import { AppProviders } from '../AppProviders'

/** Data fixa para os dados de exemplo não dependerem do dia em que o teste roda. */
export const HOJE_DOS_TESTES = new Date(2026, 9, 25)

export const LOGIN_ADMIN = USUARIO_EXEMPLO.login
export const LOGIN_VENDEDORA = VENDEDORA_EXEMPLO.login

/**
 * Base de exemplo só com os dados do administrador (a vendedora existe, sem produtos nem vendas):
 * os testes de telas contam linhas e totais sem depender dos dados dela.
 */
export function criarReposDeTeste(config: MockConfig = {}): Repositorios {
  return createMockRepositorios({
    latenciaMs: 0,
    base: baseExemplo(HOJE_DOS_TESTES, { dadosDaVendedora: false }),
    ...config,
  })
}

/** Base completa: o administrador e a vendedora têm produtos e vendas (para testar o isolamento). */
export function criarReposComVendedora(config: MockConfig = {}): Repositorios {
  return createMockRepositorios({ latenciaMs: 0, base: baseExemplo(HOJE_DOS_TESTES), ...config })
}

interface OpcoesRender {
  /** Entra antes de abrir a tela (padrão: sim, como administrador). */
  logado?: boolean
  /** Login de quem entra antes de abrir a tela (padrão: o administrador). */
  como?: string
  repos?: Repositorios
}

/** Monta a aplicação real (camadas ligadas pela composição) com o repositório em memória. */
export async function renderizarApp(rota: string, opcoes: OpcoesRender = {}) {
  const repos = opcoes.repos ?? criarReposDeTeste()
  if (opcoes.logado ?? true) await repos.auth.login(opcoes.como ?? LOGIN_ADMIN, SENHA_EXEMPLO)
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

/** Preenche o login e a senha na tela de acesso e clica em Entrar. */
export async function entrarPelaTela(user: UserEvent, login: string, senha: string) {
  await user.type(await screen.findByLabelText('Login'), login)
  await user.type(screen.getByLabelText('Senha'), senha)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

/** Intl usa espaço não separável depois de "R$". */
export const moeda = (texto: string) => new RegExp(`R\\$\\s${texto.replace(/[.]/g, '\\.')}`)

/** O Select do shadcn (Radix) abre uma lista de opções em vez de um <select> nativo. */
export async function escolherOpcao(user: UserEvent, campo: string, opcao: string | RegExp) {
  await user.click(screen.getByRole('combobox', { name: campo }))
  await user.click(await screen.findByRole('option', { name: opcao }))
}
