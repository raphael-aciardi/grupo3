import Decimal from 'decimal.js';

/**
 * Aritmética decimal exata (nada de ponto flutuante), com arredondamento
 * MEIO PARA CIMA em 2 casas, igual ao front (BigInt) e ao BigDecimal HALF_UP.
 * Ex.: 1,15 x 50% = 0,575 -> 0,58 (em float daria 0,57).
 */
const D = Decimal.clone({ precision: 60, rounding: Decimal.ROUND_HALF_UP });
export type ValorDecimal = Decimal;

/** Aceita número (convertido pelo texto, sem lixo binário), texto ou Decimal (inclui Prisma.Decimal). */
export type EntradaDecimal = number | string | { toString(): string };

function decimal(valor: EntradaDecimal): Decimal {
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) throw new RangeError('Valor numérico inválido');
    return new D(String(valor));
  }
  return new D(valor.toString());
}

/** valorTotal = quantidade x valorUnitario, em 2 casas. */
export function calcularValorTotal(
  quantidade: EntradaDecimal,
  valorUnitario: EntradaDecimal,
): Decimal {
  return decimal(quantidade)
    .times(decimal(valorUnitario))
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** Regra central (RF07): valorComissao = quantidade x valorUnitario x percentual / 100, em 2 casas. */
export function calcularComissao(
  quantidade: EntradaDecimal,
  valorUnitario: EntradaDecimal,
  percentual: EntradaDecimal,
): Decimal {
  return decimal(quantidade)
    .times(decimal(valorUnitario))
    .times(decimal(percentual))
    .dividedBy(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** Maior valor que cabe em NUMERIC(12,2). */
export const VALOR_MAXIMO = new D('9999999999.99');

export function cabeEmDinheiro(valor: Decimal): boolean {
  return valor.abs().lessThanOrEqualTo(VALOR_MAXIMO);
}

/** Texto com 2 casas para gravar em NUMERIC(12,2). */
export function paraTextoMonetario(valor: Decimal): string {
  return valor.toFixed(2);
}

/**
 * Percentual que vale para a venda: na criação, o atual do produto;
 * na edição, o guardado na comissão (nunca o atual do produto).
 */
export function percentualAplicavel(params: {
  percentualProduto: EntradaDecimal;
  percentualGuardado?: EntradaDecimal | null;
}): EntradaDecimal {
  return params.percentualGuardado ?? params.percentualProduto;
}
