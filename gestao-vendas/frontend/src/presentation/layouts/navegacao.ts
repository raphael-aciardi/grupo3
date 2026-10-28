import {
  ChartNoAxesCombined,
  CircleDollarSign,
  FileChartColumn,
  History,
  House,
  Package,
  Settings,
  ShoppingCart,
  type LucideIcon,
} from 'lucide-react'

export interface ItemNavegacao {
  para: string
  rotulo: string
  icone: LucideIcon
  /** Rotas que também deixam o item ativo (ex.: detalhes da comissão em "Comissões"). */
  ativoEm: (caminho: string) => boolean
}

export const LOGO_ICONE = ChartNoAxesCombined
export const NOME_SISTEMA = 'Vendas & Comissões'

const comeca = (prefixo: string) => (caminho: string) => caminho === prefixo || caminho.startsWith(`${prefixo}/`)

/** Itens da barra lateral, na ordem do protótipo. */
export const NAVEGACAO: ItemNavegacao[] = [
  { para: '/', rotulo: 'Início', icone: House, ativoEm: (c) => c === '/' },
  { para: '/produtos', rotulo: 'Produtos', icone: Package, ativoEm: comeca('/produtos') },
  {
    para: '/vendas/nova',
    rotulo: 'Vendas',
    icone: ShoppingCart,
    ativoEm: (c) => c === '/vendas/nova' || /^\/vendas\/\d+\/editar$/.test(c),
  },
  { para: '/comissoes', rotulo: 'Comissões', icone: CircleDollarSign, ativoEm: comeca('/comissoes') },
  { para: '/historico', rotulo: 'Histórico', icone: History, ativoEm: comeca('/historico') },
  { para: '/relatorios', rotulo: 'Relatórios', icone: FileChartColumn, ativoEm: comeca('/relatorios') },
  { para: '/configuracoes', rotulo: 'Configurações', icone: Settings, ativoEm: comeca('/configuracoes') },
]

/** Barra inferior do celular: os 4 primeiros itens + "Mais". */
export const NAVEGACAO_INFERIOR = NAVEGACAO.slice(0, 4)
export const NAVEGACAO_MAIS = NAVEGACAO.slice(4)
