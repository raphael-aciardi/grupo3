import {
  NaoEncontradoError,
  ValidacaoError,
  corpoAlteracaoStatus,
  ordenarPorDataDesc,
  totalizarVendas,
  validarPeriodo,
  type Comissao,
  type DadosVenda,
  type FiltroVendas,
  type Id,
  type Periodo,
  type Repositorios,
  type Resumo,
  type TotaisVendas,
  type VendaDetalhada,
  type VendaFormDados,
} from '@/domain'

/**
 * O formulário do protótipo tem um único "Valor da venda": vira quantidade 1 com
 * valor unitário igual ao valor da venda (a comissão fica valor × percentual).
 * Na edição, o comprador já gravado é mantido.
 */
export function paraDadosVenda(form: VendaFormDados, existente?: Pick<VendaDetalhada, 'comprador'>): DadosVenda {
  return {
    produtoId: form.produtoId,
    dataVenda: form.dataVenda,
    quantidade: 1,
    valorUnitario: form.valorVenda,
    comprador: existente?.comprador,
    observacao: form.observacao,
    statusComissao: form.status,
  }
}

/**
 * Registra a venda com o status inicial escolhido. Se a API ainda não aplicar
 * `statusComissao` (devolver PENDENTE), marca como recebida na data da venda.
 */
export async function registrarVenda(repos: Repositorios, form: VendaFormDados): Promise<VendaDetalhada> {
  const venda = await repos.vendas.registrar(paraDadosVenda(form), form.foto)
  if (form.status === 'RECEBIDA' && venda.comissao.status !== 'RECEBIDA') {
    const comissao = await repos.comissoes.alterarStatus(
      venda.comissao.id,
      corpoAlteracaoStatus(venda.comissao, { status: 'RECEBIDA', dataRecebimento: form.dataVenda }),
    )
    return { ...venda, comissao }
  }
  return venda
}

/**
 * O servidor recalcula a comissão com o percentual guardado nela.
 * Se o status mudou no formulário, aplica a mudança pelo PATCH de comissões.
 */
export async function atualizarVenda(
  repos: Repositorios,
  atual: VendaDetalhada,
  form: VendaFormDados,
): Promise<VendaDetalhada> {
  // statusComissao só vale na criação; na edição a mudança de status vai pelo PATCH abaixo.
  const dados: DadosVenda = { ...paraDadosVenda(form, atual), statusComissao: undefined }
  const venda = await repos.vendas.atualizar(atual.id, dados, form.foto)
  if (form.status === venda.comissao.status) return venda
  const alteracao =
    form.status === 'RECEBIDA'
      ? { status: 'RECEBIDA' as const, dataRecebimento: atual.comissao.dataRecebimento ?? form.dataVenda }
      : { status: 'PENDENTE' as const }
  const comissao = await repos.comissoes.alterarStatus(venda.comissao.id, corpoAlteracaoStatus(venda.comissao, alteracao))
  return { ...venda, comissao }
}

export function excluirVenda(repos: Repositorios, id: Id): Promise<void> {
  return repos.vendas.excluir(id)
}

/** A API não tem GET /vendas/{id}; buscamos na listagem. */
export async function obterVenda(repos: Repositorios, id: Id): Promise<VendaDetalhada> {
  const venda = (await repos.vendas.listar()).find((v) => v.id === id)
  if (!venda) throw new NaoEncontradoError('Venda não encontrada.')
  return venda
}

export interface Historico {
  vendas: VendaDetalhada[]
  totais: TotaisVendas
}

export async function consultarHistorico(repos: Repositorios, filtro: FiltroVendas): Promise<Historico> {
  const erroPeriodo = validarPeriodo(filtro.de, filtro.ate)
  if (erroPeriodo) throw new ValidacaoError({ ate: erroPeriodo }, erroPeriodo)
  const vendas = ordenarPorDataDesc(await repos.vendas.listar(filtro))
  return { vendas, totais: totalizarVendas(vendas) }
}

export async function ultimasVendas(repos: Repositorios, limite: number): Promise<VendaDetalhada[]> {
  return ordenarPorDataDesc(await repos.vendas.listar()).slice(0, limite)
}

export function obterResumo(repos: Repositorios, periodo: Periodo): Promise<Resumo> {
  return repos.resumo.obter(periodo)
}

export function marcarComissaoRecebida(repos: Repositorios, comissao: Comissao, dataRecebimento: string): Promise<Comissao> {
  const corpo = corpoAlteracaoStatus(comissao, { status: 'RECEBIDA', dataRecebimento })
  return repos.comissoes.alterarStatus(comissao.id, corpo)
}

export function marcarComissaoPendente(repos: Repositorios, comissao: Comissao): Promise<Comissao> {
  const corpo = corpoAlteracaoStatus(comissao, { status: 'PENDENTE' })
  return repos.comissoes.alterarStatus(comissao.id, corpo)
}

export interface CopiaDeSeguranca {
  sistema: string
  geradoEm: string
  produtos: Awaited<ReturnType<Repositorios['produtos']['listar']>>
  vendas: VendaDetalhada[]
}

/** Junta produtos e vendas (com comissões) num objeto para baixar como JSON. */
export async function exportarDados(repos: Repositorios, agora: Date = new Date()): Promise<CopiaDeSeguranca> {
  const [produtos, vendas] = await Promise.all([repos.produtos.listar(), repos.vendas.listar()])
  return { sistema: 'Vendas & Comissões', geradoEm: agora.toISOString(), produtos, vendas: ordenarPorDataDesc(vendas) }
}
