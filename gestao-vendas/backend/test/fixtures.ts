/** PNG 1x1 válido (assinatura correta), para testar upload. */
export const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

export const GIF_1X1 = Buffer.from('R0lGODlhAQABAAAAACw=', 'base64');

/** Sessões prontas para os testes de service (o dono dos dados de exemplo é o id 1). */
export const SESSAO_VENDEDOR = {
  sessaoId: 7,
  usuarioId: 1,
  papel: 'VENDEDOR',
  deveTrocarSenha: false,
} as const;
export const SESSAO_OUTRO_VENDEDOR = { ...SESSAO_VENDEDOR, sessaoId: 8, usuarioId: 2 } as const;
export const SESSAO_ADMIN = {
  ...SESSAO_VENDEDOR,
  sessaoId: 9,
  usuarioId: 3,
  papel: 'ADMIN',
} as const;
