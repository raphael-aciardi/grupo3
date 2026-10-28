import { describe, expect, it } from 'vitest'
import type { Comissao } from '../entities/comissao'
import { ValidacaoError } from '../errors'
import {
  aplicarAlteracaoStatus,
  calcularComissao,
  calcularValorTotal,
  corpoAlteracaoStatus,
  marcarComoPendente,
  marcarComoRecebida,
  percentualAplicavel,
} from './comissao'

describe('calcularComissao', () => {
  it('aplica quantidade × valorUnitario × percentual / 100', () => {
    expect(calcularComissao(2, 100, 10)).toBe(20)
    expect(calcularComissao(1, 249, 15)).toBe(37.35)
    expect(calcularComissao(3, 42, 7.5)).toBe(9.45)
  })

  it('arredonda para 2 casas, meio para cima (HALF_UP)', () => {
    // 3 × 19,99 × 7,5% = 4,49775 -> 4,50
    expect(calcularComissao(3, 19.99, 7.5)).toBe(4.5)
    // 1 × 10,05 × 5% = 0,5025 -> 0,50
    expect(calcularComissao(1, 10.05, 5)).toBe(0.5)
    // 1 × 0,10 × 5% = 0,005 -> 0,01 (exatamente no meio sobe)
    expect(calcularComissao(1, 0.1, 5)).toBe(0.01)
    // 1 × 0,10 × 4% = 0,004 -> 0,00
    expect(calcularComissao(1, 0.1, 4)).toBe(0)
  })

  it('não sofre com erros de ponto flutuante', () => {
    // Em float: 1.15 * 50 / 100 = 0.575 e Math.round(57.49999…) daria 0,57.
    expect(calcularComissao(1, 1.15, 50)).toBe(0.58)
    // 0,1 + 0,2 não importa: 3 × 0,10 × 100% = 0,30 exatos
    expect(calcularComissao(3, 0.1, 100)).toBe(0.3)
    // 1,005 já chega arredondado como valor monetário; 7 × 1,01 × 33,33% = 2,356431 -> 2,36
    expect(calcularComissao(7, 1.01, 33.33)).toBe(2.36)
  })

  it('aceita percentual 0 e 100', () => {
    expect(calcularComissao(5, 59.9, 0)).toBe(0)
    expect(calcularComissao(5, 59.9, 100)).toBe(299.5)
  })

  it('suporta valores grandes sem perder precisão', () => {
    expect(calcularComissao(10_000, 99_999.99, 12.5)).toBe(124_999_987.5)
  })

  it('devolve 0 quando algum valor não é número', () => {
    expect(calcularComissao(Number.NaN, 10, 10)).toBe(0)
    expect(calcularComissao(1, Number.POSITIVE_INFINITY, 10)).toBe(0)
  })
})

describe('calcularValorTotal', () => {
  it('multiplica e arredonda para 2 casas', () => {
    expect(calcularValorTotal(3, 19.99)).toBe(59.97)
    expect(calcularValorTotal(4, 59.9)).toBe(239.6)
  })
})

describe('percentualAplicavel', () => {
  it('na criação usa o percentual atual do produto', () => {
    expect(percentualAplicavel({ percentualProduto: 12 })).toBe(12)
  })

  it('na edição usa o percentual guardado na comissão, não o atual do produto', () => {
    expect(percentualAplicavel({ percentualProduto: 20, comissaoExistente: { percentual: 10 } })).toBe(10)
  })
})

describe('transições de status da comissão', () => {
  const pendente: Comissao = { id: 1, vendaId: 1, percentual: 10, valor: 25, status: 'PENDENTE' }

  it('nasce PENDENTE e vai para RECEBIDA com data', () => {
    const recebida = marcarComoRecebida(pendente, '2026-10-20')
    expect(recebida).toEqual({ ...pendente, status: 'RECEBIDA', dataRecebimento: '2026-10-20' })
    expect(pendente.status).toBe('PENDENTE') // não muta o original
  })

  it('exige data de recebimento para marcar RECEBIDA', () => {
    expect(() => marcarComoRecebida(pendente, undefined)).toThrow(ValidacaoError)
    expect(() => marcarComoRecebida(pendente, '  ')).toThrow(ValidacaoError)
    try {
      marcarComoRecebida(pendente, '')
    } catch (erro) {
      expect(erro).toBeInstanceOf(ValidacaoError)
      expect((erro as ValidacaoError).campos).toEqual({ dataRecebimento: 'Informe a data de recebimento' })
    }
  })

  it('rejeita data inválida', () => {
    expect(() => marcarComoRecebida(pendente, '2026-02-30')).toThrow('Confira os campos destacados.')
    expect(() => marcarComoRecebida(pendente, '20/10/2026')).toThrow(ValidacaoError)
  })

  it('voltar para PENDENTE apaga a data de recebimento', () => {
    const recebida = marcarComoRecebida(pendente, '2026-10-20')
    const deVolta = marcarComoPendente(recebida)
    expect(deVolta.status).toBe('PENDENTE')
    expect(deVolta).not.toHaveProperty('dataRecebimento')
  })

  it('aplicarAlteracaoStatus segue as mesmas regras', () => {
    expect(aplicarAlteracaoStatus(pendente, { status: 'RECEBIDA', dataRecebimento: '2026-10-01' }).status).toBe(
      'RECEBIDA',
    )
    expect(() => aplicarAlteracaoStatus(pendente, { status: 'RECEBIDA' })).toThrow(ValidacaoError)
    const recebida = marcarComoRecebida(pendente, '2026-10-01')
    expect(aplicarAlteracaoStatus(recebida, { status: 'PENDENTE', dataRecebimento: '2026-10-01' })).not.toHaveProperty(
      'dataRecebimento',
    )
  })

  it('corpo do PATCH não envia data ao voltar para PENDENTE', () => {
    const recebida = marcarComoRecebida(pendente, '2026-10-01')
    expect(corpoAlteracaoStatus(recebida, { status: 'PENDENTE', dataRecebimento: '2026-10-01' })).toEqual({
      status: 'PENDENTE',
    })
    expect(corpoAlteracaoStatus(pendente, { status: 'RECEBIDA', dataRecebimento: '2026-10-05' })).toEqual({
      status: 'RECEBIDA',
      dataRecebimento: '2026-10-05',
    })
  })
})
