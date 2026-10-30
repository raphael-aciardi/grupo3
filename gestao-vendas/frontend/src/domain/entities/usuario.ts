export type Id = number

export const PAPEIS = ['ADMIN', 'VENDEDOR'] as const
/** ADMIN gerencia os usuários e vê os dados de todos; VENDEDOR vê só os próprios. */
export type Papel = (typeof PAPEIS)[number]

export interface Usuario {
  id: Id
  nome: string
  /** Minúsculo e único; usado no login. */
  login: string
  papel: Papel
  /** Usuário desativado não entra (os dados dele continuam). */
  ativo: boolean
  /** Senha provisória (criada ou redefinida pelo admin): precisa trocar para continuar. */
  deveTrocarSenha: boolean
  /** Data e hora ISO. */
  criadoEm: string
}

/** Dono de um produto ou venda, como vem nas respostas da API. */
export interface Dono {
  id: Id
  nome: string
}

/** Dados que o admin define ao criar ou editar um usuário. */
export interface DadosUsuario {
  nome: string
  login: string
  papel: Papel
}

export interface NovoUsuario extends DadosUsuario {
  /** Senha provisória: o usuário troca no primeiro acesso. */
  senha: string
}

export interface FiltroUsuarios {
  /** Nome ou login. */
  busca?: string
  papel?: Papel
  ativo?: boolean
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
