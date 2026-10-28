import type { AlteracaoStatusComissao, Comissao } from '../entities/comissao'
import { ValidacaoError } from '../errors'
import { dataISOValida } from '../shared/datas'

/*
 * Aritmética em inteiros (BigInt) para não sofrer com erros de ponto flutuante:
 * 1,15 x 50 / 100 = 0,575 vira 0,57 com Math.round em float, mas o correto é 0,58.
 * Arredondamento HALF_UP em 2 casas, o mesmo de BigDecimal.setScale(2, RoundingMode.HALF_UP).
 */
const ESCALA_QTD = 1_000n // quantidade com até 3 casas
const ESCALA_VALOR = 100n // valores monetários com 2 casas
const ESCALA_PERC = 10_000n // percentual com até 4 casas

function escalar(valor: number, escala: bigint): bigint {
  return BigInt(Math.round(valor * Number(escala)))
}

function dividirArredondandoMeioParaCima(numerador: bigint, denominador: bigint): bigint {
  const negativo = numerador < 0n !== denominador < 0n
  const n = numerador < 0n ? -numerador : numerador
  const d = denominador < 0n ? -denominador : denominador
  const q = (2n * n + d) / (2n * d)
  return negativo ? -q : q
}

function centavosParaReais(centavos: bigint): number {
  return Number(centavos) / 100
}

/** valorTotal = quantidade x valorUnitario, em 2 casas. */
export function calcularValorTotal(quantidade: number, valorUnitario: number): number {
  if (![quantidade, valorUnitario].every(Number.isFinite)) return 0
  const numerador = escalar(quantidade, ESCALA_QTD) * escalar(valorUnitario, ESCALA_VALOR)
  // numerador está em (milésimos x centavos); para centavos, divide por ESCALA_QTD.
  return centavosParaReais(dividirArredondandoMeioParaCima(numerador, ESCALA_QTD))
}

/**
 * Regra central: valorComissao = quantidade x valorUnitario x percentual / 100,
 * arredondado para 2 casas (meio para cima).
 */
export function calcularComissao(quantidade: number, valorUnitario: number, percentual: number): number {
  if (![quantidade, valorUnitario, percentual].every(Number.isFinite)) return 0
  const numerador =
    escalar(quantidade, ESCALA_QTD) * escalar(valorUnitario, ESCALA_VALOR) * escalar(percentual, ESCALA_PERC)
  // numerador = q*v*p x 1000 x 100 x 10000 (v em reais). Em centavos queremos (q*v*p/100) x 100 = q*v*p,
  // logo dividimos pelas três escalas.
  const denominador = ESCALA_QTD * ESCALA_VALOR * ESCALA_PERC
  return centavosParaReais(dividirArredondandoMeioParaCima(numerador, denominador))
}

/**
 * Percentual que vale para a venda: na criação, o percentual atual do produto;
 * na edição, o percentual guardado na comissão (nunca o atual do produto).
 */
export function percentualAplicavel(params: {
  percentualProduto: number
  comissaoExistente?: Pick<Comissao, 'percentual'>
}): number {
  return params.comissaoExistente?.percentual ?? params.percentualProduto
}

// ---------------------------------------------------------------------------
// Transições de status
// ---------------------------------------------------------------------------

/** PENDENTE -> RECEBIDA. Exige data de recebimento válida. */
export function marcarComoRecebida(comissao: Comissao, dataRecebimento: string | undefined): Comissao {
  if (!dataRecebimento || dataRecebimento.trim() === '') {
    throw new ValidacaoError({ dataRecebimento: 'Informe a data de recebimento' })
  }
  if (!dataISOValida(dataRecebimento)) {
    throw new ValidacaoError({ dataRecebimento: 'Informe uma data válida' })
  }
  return { ...comissao, status: 'RECEBIDA', dataRecebimento }
}

/** RECEBIDA -> PENDENTE. Apaga a data de recebimento. */
export function marcarComoPendente(comissao: Comissao): Comissao {
  const resto: Comissao = { ...comissao, status: 'PENDENTE' }
  delete resto.dataRecebimento
  return resto
}

/** Aplica uma alteração de status respeitando as regras acima. */
export function aplicarAlteracaoStatus(comissao: Comissao, alteracao: AlteracaoStatusComissao): Comissao {
  return alteracao.status === 'RECEBIDA'
    ? marcarComoRecebida(comissao, alteracao.dataRecebimento)
    : marcarComoPendente(comissao)
}

/** Corpo do PATCH /comissoes/{id} para a alteração desejada (valida antes de enviar). */
export function corpoAlteracaoStatus(comissao: Comissao, alteracao: AlteracaoStatusComissao): AlteracaoStatusComissao {
  const nova = aplicarAlteracaoStatus(comissao, alteracao)
  return nova.status === 'RECEBIDA'
    ? { status: 'RECEBIDA', dataRecebimento: nova.dataRecebimento }
    : { status: 'PENDENTE' }
}
