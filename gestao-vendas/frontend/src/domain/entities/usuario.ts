export type Id = number

export interface Usuario {
  id: Id
  nome: string
  /** O acesso é só por senha; o login pode não vir da API. */
  login?: string
}

/** Preferências de notificação, guardadas só neste navegador. */
export interface Preferencias {
  /** Mostra no Início um aviso com a quantidade de comissões pendentes. */
  avisoPendentesNoInicio: boolean
  /** Mostra o valor da comissão no aviso depois de registrar uma venda. */
  comissaoNoAvisoDeVenda: boolean
}

export const PREFERENCIAS_PADRAO: Preferencias = {
  avisoPendentesNoInicio: false,
  comissaoNoAvisoDeVenda: true,
}
