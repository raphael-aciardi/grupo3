import {
  calcularComissao,
  calcularValorTotal,
  paraISO,
  somarDias,
  type Comissao,
  type Dono,
  type Produto,
  type Usuario,
  type Venda,
} from '@/domain'

/** Senha de exemplo do modo mock (não existe no back-end real). */
export const SENHA_EXEMPLO = '123456'

/** Administrador de exemplo, dono dos dados do protótipo (como o usuário que a migração promove). */
export const USUARIO_EXEMPLO: Usuario = {
  id: 1,
  nome: 'Bruno Moreira',
  login: 'admin',
  papel: 'ADMIN',
  ativo: true,
  deveTrocarSenha: false,
  criadoEm: '2025-04-01T12:00:00.000Z',
}

/** Vendedora de exemplo, com os próprios produtos e vendas (para ver o isolamento). */
export const VENDEDORA_EXEMPLO: Usuario = {
  id: 2,
  nome: 'Ana Souza',
  login: 'ana',
  papel: 'VENDEDOR',
  ativo: true,
  deveTrocarSenha: false,
  criadoEm: '2026-01-10T12:00:00.000Z',
}

/** Usuário do mock: o perfil mais a senha (que nunca sai nas respostas). */
export interface UsuarioMock extends Usuario {
  senha: string
}

const donoDe = (u: Usuario): Dono => ({ id: u.id, nome: u.nome })

function svgParaDataUrl(conteudo: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#f1f5f9"/>${conteudo}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** Ilustrações simples (sem rede) para as fotos dos produtos de exemplo. */
const ILUSTRACOES: Record<string, string> = {
  notebook:
    '<rect x="88" y="96" width="224" height="148" rx="10" fill="#1f2937"/>' +
    '<rect x="100" y="108" width="200" height="124" rx="4" fill="#3b5b8c"/>' +
    '<path d="M100 232 L300 108 L300 232 Z" fill="#2d4a75"/>' +
    '<path d="M60 252 H340 L322 280 H78 Z" fill="#374151"/><rect x="176" y="256" width="48" height="6" rx="3" fill="#1f2937"/>',
  mouse:
    '<ellipse cx="200" cy="210" rx="70" ry="104" fill="#1f2937"/>' +
    '<path d="M200 106 V190" stroke="#4b5563" stroke-width="4"/>' +
    '<rect x="192" y="138" width="16" height="30" rx="8" fill="#6b7280"/>' +
    '<ellipse cx="176" cy="160" rx="18" ry="34" fill="#ffffff" opacity="0.08"/>',
  teclado:
    '<rect x="40" y="148" width="320" height="110" rx="10" fill="#111827"/>' +
    Array.from({ length: 4 }, (_, l) =>
      Array.from({ length: 12 }, (_, c) => `<rect x="${54 + c * 25}" y="${160 + l * 22}" width="20" height="16" rx="3" fill="#374151"/>`).join(''),
    ).join('') +
    '<rect x="40" y="252" width="320" height="6" rx="3" fill="#dc2626"/>',
  monitor:
    '<rect x="62" y="84" width="276" height="170" rx="8" fill="#111827"/>' +
    '<rect x="72" y="94" width="256" height="150" rx="3" fill="#1e3a8a"/>' +
    '<path d="M72 244 L328 94 V244 Z" fill="#b91c1c" opacity="0.55"/>' +
    '<rect x="186" y="254" width="28" height="44" fill="#374151"/><rect x="138" y="296" width="124" height="12" rx="6" fill="#1f2937"/>',
  cadeira:
    '<rect x="142" y="60" width="116" height="170" rx="40" fill="#111827"/>' +
    '<rect x="186" y="74" width="28" height="140" rx="10" fill="#dc2626"/>' +
    '<rect x="126" y="220" width="148" height="40" rx="16" fill="#1f2937"/>' +
    '<rect x="194" y="260" width="12" height="54" fill="#374151"/>' +
    '<path d="M130 330 L200 310 L270 330" stroke="#374151" stroke-width="10" fill="none" stroke-linecap="round"/>',
}

/** Foto genérica com as iniciais (produtos cadastrados sem a ilustração). */
export function fotoPlaceholder(nome: string, fundo: string, frente: string): string {
  const iniciais = nome
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">` +
    `<rect width="400" height="400" fill="${fundo}"/>` +
    `<circle cx="200" cy="200" r="120" fill="${frente}" opacity="0.18"/>` +
    `<text x="200" y="228" font-family="system-ui,sans-serif" font-size="96" font-weight="700" fill="${frente}" text-anchor="middle">${iniciais}</text>` +
    `</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const PALETA: Array<[string, string]> = [
  ['#dbeafe', '#1e3a8a'],
  ['#dcfce7', '#14532d'],
  ['#ffedd5', '#7c2d12'],
  ['#ede9fe', '#4c1d95'],
  ['#e2e8f0', '#1e293b'],
]

export function corDaFoto(indice: number): [string, string] {
  return PALETA[indice % PALETA.length] ?? ['#e2e8f0', '#1e293b']
}

function produto(
  id: number,
  nome: string,
  categoria: string,
  fornecedor: string,
  preco: number,
  percentualComissao: number,
  ilustracao: keyof typeof ILUSTRACOES | null,
  descricao?: string,
  dono: Usuario = USUARIO_EXEMPLO,
): Produto {
  const [fundo, frente] = corDaFoto(id - 1)
  return {
    id,
    nome,
    categoria,
    fornecedor,
    descricao,
    preco,
    percentualComissao,
    ativo: true,
    fotoUrl: ilustracao ? svgParaDataUrl(ILUSTRACOES[ilustracao] ?? '') : fotoPlaceholder(nome, fundo, frente),
    dono: donoDe(dono),
  }
}

/** Os 5 produtos do protótipo. */
export function produtosExemplo(): Produto[] {
  return [
    produto(1, 'Notebook Dell Inspiron', 'Informática', 'Dell', 2500, 5, 'notebook', 'Notebook 15,6" com SSD de 512 GB.'),
    produto(2, 'Mouse Sem Fio', 'Informática', 'Logitech', 250, 5, 'mouse'),
    produto(3, 'Teclado Mecânico', 'Informática', 'Redragon', 400, 5, 'teclado', 'Switches azuis, ABNT2.'),
    produto(4, 'Monitor 24"', 'Informática', 'AOC', 1200, 5, 'monitor'),
    produto(5, 'Cadeira Gamer', 'Móveis', 'Flexform', 800, 3, 'cadeira'),
  ]
}

interface VendaSemente {
  data: string
  produtoId: number
  valor: number
  /** Data do recebimento; ausente = PENDENTE. */
  recebidaEm?: string
  observacao?: string
}

/** Vendas de abril/2025 iguais às do protótipo. */
const ABRIL_2025: VendaSemente[] = [
  { data: '2025-04-05', produtoId: 5, valor: 800, recebidaEm: '2025-04-20' },
  { data: '2025-04-07', produtoId: 4, valor: 1200, recebidaEm: '2025-04-18' },
  { data: '2025-04-08', produtoId: 3, valor: 400, recebidaEm: '2025-04-16' },
  { data: '2025-04-09', produtoId: 2, valor: 250 },
  {
    data: '2025-04-10',
    produtoId: 1,
    valor: 2500,
    recebidaEm: '2025-04-15',
    observacao: 'Pagamento realizado pelo fornecedor.',
  },
]

/** Variação do valor em relação ao preço de tabela (determinística). */
/** Ordem dos produtos dentro do mês: Notebook, Monitor, Teclado, Cadeira, Mouse. */
const ORDEM_DO_MES = [1, 4, 3, 5, 2]

/**
 * De maio/2025 até o mês de `hoje`: de 2 a 5 vendas por mês (mais vendas com o tempo e
 * valores subindo 3% ao mês), para o gráfico de evolução crescer como no protótipo.
 * Monitor, Teclado e Mouse ficam pendentes; Notebook e Cadeira são recebidos de 7 a 11 dias depois.
 */
function sementesMensais(hoje: Date, produtos: Produto[]): VendaSemente[] {
  const hojeIso = paraISO(hoje)
  const sementes: VendaSemente[] = []
  let k = 0
  for (let d = new Date(2025, 4, 1); d <= hoje; d = new Date(d.getFullYear(), d.getMonth() + 1, 1), k++) {
    const quantidade = Math.min(5, 2 + Math.floor(k / 4))
    for (let j = 0; j < quantidade; j++) {
      const data = paraISO(new Date(d.getFullYear(), d.getMonth(), 2 + j * 3))
      if (data > hojeIso) continue
      const p = produtos.find((x) => x.id === ORDEM_DO_MES[j])
      if (!p) continue
      const valor = Math.round(p.preco * (1 + k * 0.03) * 100) / 100
      const recebidaEm = somarDias(data, 7 + j)
      const pendente = j === 1 || j === 2 || j === 4
      const recebida = !pendente && recebidaEm <= hojeIso
      sementes.push({ data, produtoId: p.id, valor, recebidaEm: recebida ? recebidaEm : undefined })
    }
  }
  return sementes
}

/** Produtos e vendas recentes da vendedora de exemplo. */
function dadosDaVendedora(hoje: Date): { produtos: Produto[]; sementes: VendaSemente[] } {
  const ana = VENDEDORA_EXEMPLO
  const produtos = [
    produto(6, 'Webcam Full HD', 'Informática', 'Logitech', 350, 6, null, undefined, ana),
    produto(7, 'Headphone Bluetooth', 'Áudio', 'JBL', 450, 6, null, undefined, ana),
  ]
  const hojeIso = paraISO(hoje)
  const sementes: VendaSemente[] = [
    { data: somarDias(hojeIso, -45), produtoId: 6, valor: 350, recebidaEm: somarDias(hojeIso, -35) },
    { data: somarDias(hojeIso, -20), produtoId: 7, valor: 450 },
    { data: somarDias(hojeIso, -6), produtoId: 6, valor: 340 },
  ]
  return { produtos, sementes }
}

export interface BaseExemplo {
  usuarios: UsuarioMock[]
  produtos: Produto[]
  vendas: Venda[]
  comissoes: Comissao[]
}

export interface OpcoesBaseExemplo {
  /** Inclui produtos e vendas da vendedora de exemplo (padrão: true). Sem eles, ela existe mas não tem dados. */
  dadosDaVendedora?: boolean
}

export function baseExemplo(hoje: Date = new Date(), opcoes: OpcoesBaseExemplo = {}): BaseExemplo {
  const daVendedora = (opcoes.dadosDaVendedora ?? true) ? dadosDaVendedora(hoje) : { produtos: [], sementes: [] }
  const produtos = [...produtosExemplo(), ...daVendedora.produtos]
  const sementes = [...ABRIL_2025, ...sementesMensais(hoje, produtos), ...daVendedora.sementes].sort((a, b) =>
    a.data.localeCompare(b.data),
  )
  const vendas: Venda[] = []
  const comissoes: Comissao[] = []

  sementes.forEach((s, i) => {
    const p = produtos.find((x) => x.id === s.produtoId)
    if (!p) return
    const id = i + 1
    vendas.push({
      id,
      produtoId: p.id,
      dataVenda: s.data,
      quantidade: 1,
      valorUnitario: s.valor,
      valorTotal: calcularValorTotal(1, s.valor),
      observacao: s.observacao,
    })
    comissoes.push({
      id,
      vendaId: id,
      percentual: p.percentualComissao,
      valor: calcularComissao(1, s.valor, p.percentualComissao),
      status: s.recebidaEm ? 'RECEBIDA' : 'PENDENTE',
      dataRecebimento: s.recebidaEm,
    })
  })

  const usuarios: UsuarioMock[] = [
    { ...USUARIO_EXEMPLO, senha: SENHA_EXEMPLO },
    { ...VENDEDORA_EXEMPLO, senha: SENHA_EXEMPLO },
  ]
  return { usuarios, produtos, vendas, comissoes }
}
