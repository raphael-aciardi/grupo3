/**
 * Erro de regra de negócio ligado a campos (vira HTTP 400 no filtro global).
 * Não depende do Nest, então pode ser lançado pelas regras puras de `domain/`.
 */
export class ErroValidacao extends Error {
  readonly campos: Readonly<Record<string, string>>;

  constructor(campos: Record<string, string>, mensagem = 'Dados inválidos') {
    super(mensagem);
    this.name = 'ErroValidacao';
    this.campos = campos;
  }
}

export interface ErroDeCampo {
  campo: string;
  mensagem: string;
}

/** Corpo padrão das respostas de erro da API. */
export interface CorpoErro {
  mensagem: string;
  /** Situações que o front trata de forma especial (ex.: TROCA_DE_SENHA_OBRIGATORIA). */
  codigo?: string;
  erros?: ErroDeCampo[];
}

export const MENSAGEM_DADOS_INVALIDOS = 'Dados inválidos';

export function corpoValidacao(
  campos: Record<string, string>,
  mensagem = MENSAGEM_DADOS_INVALIDOS,
): CorpoErro {
  return {
    mensagem,
    erros: Object.entries(campos).map(([campo, msg]) => ({ campo, mensagem: msg })),
  };
}
