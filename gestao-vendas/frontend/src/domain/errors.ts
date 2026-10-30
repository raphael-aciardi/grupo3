/**
 * Erros que a aplicação sabe tratar. As implementações de repositório (HTTP ou mock)
 * traduzem as respostas para estes tipos; as camadas de cima não conhecem status HTTP.
 */
export class ErroDominio extends Error {
  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

/** Sessão ausente ou expirada (HTTP 401). */
export class NaoAutenticadoError extends ErroDominio {
  constructor(message = 'Sua sessão expirou. Entre novamente.') {
    super(message)
  }
}

/** Login ou senha incorretos na tela de acesso (a mensagem não diz qual dos dois). */
export class CredenciaisInvalidasError extends ErroDominio {
  constructor(message = 'Login ou senha incorretos.') {
    super(message)
  }
}

/** Erros de validação por campo (HTTP 400). As chaves são os nomes dos campos. */
export class ValidacaoError extends ErroDominio {
  readonly campos: Readonly<Record<string, string>>

  constructor(campos: Record<string, string>, message = 'Confira os campos destacados.') {
    super(message)
    this.campos = campos
  }
}

/** Sem permissão para a operação (HTTP 403), ex.: o admin alterando o registro de outro usuário. */
export class AcessoNegadoError extends ErroDominio {
  constructor(message = 'Você não tem permissão para fazer isso.') {
    super(message)
  }
}

/** Senha provisória: a API só libera o resto depois da troca (HTTP 403 TROCA_DE_SENHA_OBRIGATORIA). */
export class TrocaDeSenhaObrigatoriaError extends AcessoNegadoError {
  constructor(message = 'Troque sua senha para continuar.') {
    super(message)
  }
}

/** Recurso não encontrado (HTTP 404). */
export class NaoEncontradoError extends ErroDominio {
  constructor(message = 'Registro não encontrado.') {
    super(message)
  }
}

/** Falha de rede ou erro inesperado do servidor. */
export class ErroInesperado extends ErroDominio {
  constructor(message = 'Não foi possível concluir a operação. Tente novamente.') {
    super(message)
  }
}

export function mensagemDoErro(erro: unknown): string {
  if (erro instanceof ErroDominio) return erro.message
  return new ErroInesperado().message
}
