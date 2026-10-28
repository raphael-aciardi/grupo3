import { useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { AppRoutes } from '@/presentation/routes/AppRoutes'
import '@/presentation/styles/index.css'
import { AppProviders } from './AppProviders'
import { criarRepositorios, dicaLogin } from './config'

export function App() {
  const [repositorios] = useState(criarRepositorios)
  return (
    <AppProviders repositorios={repositorios}>
      <BrowserRouter>
        <AppRoutes dicaLogin={dicaLogin} />
      </BrowserRouter>
    </AppProviders>
  )
}
