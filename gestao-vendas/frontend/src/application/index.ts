export { RepositoriosProvider } from './di/RepositoriosProvider'
export { useRepositorios } from './di/repositoriosContext'
export { AuthProvider } from './auth/AuthProvider'
export { useAuth, type AuthContextValue, type MotivoSaida } from './auth/authContext'
export { useRecurso, type Recurso, type EstadoRecurso } from './hooks/useRecurso'
export { useAcao } from './hooks/useAcao'
export { useLogin, useLogout, useAlterarSenha, useAtualizarPerfil, usePreferencias } from './hooks/useAuthHooks'
export { useProdutos, useProduto, useSalvarProduto, useDesativarProduto } from './hooks/useProdutos'
export { useUsuarios, useSalvarUsuario, useAlterarSituacaoUsuario, useRedefinirSenha } from './hooks/useUsuarios'
export {
  useRegistrarVenda,
  useAtualizarVenda,
  useExcluirVenda,
  useVenda,
  useHistorico,
  useUltimasVendas,
  useResumo,
  useMarcarComissao,
  useExportarDados,
} from './hooks/useVendas'
export type { Historico, CopiaDeSeguranca } from './use-cases/vendas'
