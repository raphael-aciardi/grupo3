import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/presentation/layouts/AppLayout'
import { ComissaoDetalhePage } from '@/presentation/pages/ComissaoDetalhePage'
import { ComissoesPage } from '@/presentation/pages/ComissoesPage'
import { ConfiguracoesPage } from '@/presentation/pages/ConfiguracoesPage'
import { EditarVendaPage } from '@/presentation/pages/EditarVendaPage'
import { HistoricoPage } from '@/presentation/pages/HistoricoPage'
import { InicioPage } from '@/presentation/pages/InicioPage'
import { LoginPage } from '@/presentation/pages/LoginPage'
import { NaoEncontradoPage } from '@/presentation/pages/NaoEncontradoPage'
import { NovaVendaPage } from '@/presentation/pages/NovaVendaPage'
import { EditarProdutoPage, NovoProdutoPage } from '@/presentation/pages/ProdutoFormPage'
import { ProdutosPage } from '@/presentation/pages/ProdutosPage'
import { RelatoriosPage } from '@/presentation/pages/RelatoriosPage'
import { TrocarSenhaObrigatoriaPage } from '@/presentation/pages/TrocarSenhaObrigatoriaPage'
import { AguardarSessao } from './AguardarSessao'
import { RequireAuth } from './RequireAuth'

interface AppRoutesProps {
  /** Texto de ajuda na tela de login (ex.: modo demonstração). */
  dicaLogin?: string
}

export function AppRoutes({ dicaLogin }: AppRoutesProps) {
  return (
    <AguardarSessao>
      <Routes>
        <Route path="/login" element={<LoginPage dica={dicaLogin} />} />
        <Route path="/trocar-senha" element={<TrocarSenhaObrigatoriaPage />} />
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<InicioPage />} />
          <Route path="produtos" element={<ProdutosPage />} />
          <Route path="produtos/novo" element={<NovoProdutoPage />} />
          <Route path="produtos/:id/editar" element={<EditarProdutoPage />} />
          <Route path="vendas" element={<Navigate to="/vendas/nova" replace />} />
          <Route path="vendas/nova" element={<NovaVendaPage />} />
          <Route path="vendas/:id/editar" element={<EditarVendaPage />} />
          <Route path="comissoes" element={<ComissoesPage />} />
          <Route path="comissoes/:id" element={<ComissaoDetalhePage />} />
          <Route path="historico" element={<HistoricoPage />} />
          <Route path="relatorios" element={<RelatoriosPage />} />
          <Route path="configuracoes" element={<Navigate to="/configuracoes/perfil" replace />} />
          <Route path="configuracoes/:secao" element={<ConfiguracoesPage />} />
          <Route path="*" element={<NaoEncontradoPage />} />
        </Route>
      </Routes>
    </AguardarSessao>
  )
}
