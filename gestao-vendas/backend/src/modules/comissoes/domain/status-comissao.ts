import { ErroValidacao } from '../../../common/erros/erro-validacao';
import { dataISOValida } from '../../../common/util/datas';

export const STATUS_COMISSAO = ['PENDENTE', 'RECEBIDA'] as const;
export type StatusComissao = (typeof STATUS_COMISSAO)[number];

export interface EstadoComissao {
  status: StatusComissao;
  /** AAAA-MM-DD; null quando PENDENTE. */
  dataRecebimento: string | null;
}

/**
 * Estado inicial ao registrar a venda (RF08, passo 1): PENDENTE por padrão;
 * RECEBIDA usa a data da venda como data de recebimento.
 */
export function estadoInicial(
  statusInicial: StatusComissao | undefined,
  dataVenda: string,
): EstadoComissao {
  return statusInicial === 'RECEBIDA'
    ? { status: 'RECEBIDA', dataRecebimento: dataVenda }
    : { status: 'PENDENTE', dataRecebimento: null };
}

/**
 * Mudança de status (PATCH /comissoes/{id}): RECEBIDA exige data de recebimento válida;
 * PENDENTE apaga a data (recebimento marcado por engano).
 */
export function aplicarAlteracaoStatus(alteracao: {
  status: StatusComissao;
  dataRecebimento?: string;
}): EstadoComissao {
  if (alteracao.status === 'PENDENTE') return { status: 'PENDENTE', dataRecebimento: null };
  const data = alteracao.dataRecebimento?.trim();
  if (!data) throw new ErroValidacao({ dataRecebimento: 'Informe a data de recebimento' });
  if (!dataISOValida(data)) throw new ErroValidacao({ dataRecebimento: 'Informe uma data válida' });
  return { status: 'RECEBIDA', dataRecebimento: data };
}
