import {
  cabeEmDinheiro,
  calcularComissao,
  calcularValorTotal,
  paraTextoMonetario,
  percentualAplicavel,
} from './calculo-comissao';

/** Mesmos casos do front (domain/rules/comissao.test.ts), para os dois lados baterem. */
const comissao = (q: number, v: number, p: number | string) =>
  paraTextoMonetario(calcularComissao(q, v, p));

describe('calcularComissao', () => {
  it('aplica quantidade × valorUnitario × percentual / 100', () => {
    expect(comissao(1, 2500, 5)).toBe('125.00'); // exemplo do SDD
    expect(comissao(2, 100, 10)).toBe('20.00');
    expect(comissao(1, 249, 15)).toBe('37.35');
    expect(comissao(3, 42, 7.5)).toBe('9.45');
  });

  it('arredonda para 2 casas, meio para cima (HALF_UP)', () => {
    expect(comissao(3, 19.99, 7.5)).toBe('4.50'); // 4,49775
    expect(comissao(1, 10.05, 5)).toBe('0.50'); // 0,5025
    expect(comissao(1, 0.1, 5)).toBe('0.01'); // 0,005 exatamente no meio sobe
    expect(comissao(1, 0.1, 4)).toBe('0.00'); // 0,004
  });

  it('não sofre com erros de ponto flutuante', () => {
    expect(comissao(1, 1.15, 50)).toBe('0.58'); // em float daria 0,57
    expect(comissao(3, 0.1, 100)).toBe('0.30');
    expect(comissao(7, 1.01, 33.33)).toBe('2.36'); // 2,356431
  });

  it('aceita percentual 0 e 100', () => {
    expect(comissao(5, 59.9, 0)).toBe('0.00');
    expect(comissao(5, 59.9, 100)).toBe('299.50');
  });

  it('suporta valores grandes sem perder precisão', () => {
    expect(comissao(10_000, 99_999.99, 12.5)).toBe('124999987.50');
    expect(comissao(1, 9_999_999_999.99, 99.99)).toBe('9998999999.99');
  });

  it('aceita o percentual vindo do banco como texto/Decimal', () => {
    expect(comissao(1, 2500, '5.00')).toBe('125.00');
  });

  it('recusa números não finitos', () => {
    expect(() => calcularComissao(Number.NaN, 10, 10)).toThrow(RangeError);
    expect(() => calcularComissao(1, Number.POSITIVE_INFINITY, 10)).toThrow(RangeError);
  });
});

describe('calcularValorTotal', () => {
  it('multiplica e arredonda para 2 casas', () => {
    expect(paraTextoMonetario(calcularValorTotal(3, 19.99))).toBe('59.97');
    expect(paraTextoMonetario(calcularValorTotal(4, 59.9))).toBe('239.60');
    expect(paraTextoMonetario(calcularValorTotal(1, 2500))).toBe('2500.00');
  });

  it('confere se cabe em NUMERIC(12,2)', () => {
    expect(cabeEmDinheiro(calcularValorTotal(1, 9_999_999_999.99))).toBe(true);
    expect(cabeEmDinheiro(calcularValorTotal(2, 9_999_999_999.99))).toBe(false);
  });
});

describe('percentualAplicavel', () => {
  it('na criação usa o percentual atual do produto', () => {
    expect(percentualAplicavel({ percentualProduto: 12 })).toBe(12);
  });

  it('na edição usa o percentual guardado na comissão, não o atual do produto', () => {
    expect(percentualAplicavel({ percentualProduto: 20, percentualGuardado: 10 })).toBe(10);
  });
});
