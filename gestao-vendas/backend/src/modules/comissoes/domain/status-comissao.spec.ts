import { ErroValidacao } from '../../../common/erros/erro-validacao';
import { aplicarAlteracaoStatus, estadoInicial } from './status-comissao';

describe('estadoInicial', () => {
  it('nasce PENDENTE por padrão, sem data', () => {
    expect(estadoInicial(undefined, '2026-10-20')).toEqual({
      status: 'PENDENTE',
      dataRecebimento: null,
    });
    expect(estadoInicial('PENDENTE', '2026-10-20').dataRecebimento).toBeNull();
  });

  it('RECEBIDA usa a data da venda como recebimento', () => {
    expect(estadoInicial('RECEBIDA', '2026-10-20')).toEqual({
      status: 'RECEBIDA',
      dataRecebimento: '2026-10-20',
    });
  });
});

describe('aplicarAlteracaoStatus', () => {
  it('RECEBIDA exige data de recebimento', () => {
    expect(() => aplicarAlteracaoStatus({ status: 'RECEBIDA' })).toThrow(ErroValidacao);
    try {
      aplicarAlteracaoStatus({ status: 'RECEBIDA', dataRecebimento: '  ' });
    } catch (erro) {
      expect((erro as ErroValidacao).campos).toEqual({
        dataRecebimento: 'Informe a data de recebimento',
      });
    }
  });

  it('RECEBIDA recusa data inexistente', () => {
    expect(() =>
      aplicarAlteracaoStatus({ status: 'RECEBIDA', dataRecebimento: '2026-02-30' }),
    ).toThrow(ErroValidacao);
  });

  it('RECEBIDA com data válida', () => {
    expect(aplicarAlteracaoStatus({ status: 'RECEBIDA', dataRecebimento: '2026-10-25' })).toEqual({
      status: 'RECEBIDA',
      dataRecebimento: '2026-10-25',
    });
  });

  it('PENDENTE apaga a data, mesmo se enviada', () => {
    expect(aplicarAlteracaoStatus({ status: 'PENDENTE', dataRecebimento: '2026-10-25' })).toEqual({
      status: 'PENDENTE',
      dataRecebimento: null,
    });
  });
});
