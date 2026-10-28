import { registerAs } from '@nestjs/config';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Configuração tipada lida via ConfigService (nunca process.env espalhado). */
export const configuracao = registerAs('app', () => {
  const ambiente = process.env.NODE_ENV ?? 'development';
  return {
    ambiente,
    // Na Vercel (VERCEL=1) sempre se comporta como produção: HTTPS, cookie Secure, Blob obrigatório.
    producao: ambiente === 'production' || process.env.VERCEL === '1',
    porta: Number(process.env.PORT ?? 3000),
    corsOrigem: process.env.CORS_ORIGEM || undefined,
    blobToken: process.env.BLOB_READ_WRITE_TOKEN || undefined,
    // Conexão nova da Vercel: BLOB_STORE_ID + token OIDC injetado na função (sem read-write token).
    blobStoreId: process.env.BLOB_STORE_ID || undefined,
    pastaFotosLocal: process.env.PASTA_FOTOS_LOCAL || join(tmpdir(), 'gestao-vendas-fotos'),
  };
});

export type Configuracao = ReturnType<typeof configuracao>;
