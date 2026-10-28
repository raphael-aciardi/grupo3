import 'reflect-metadata';
import { validarAmbiente } from './validacao-env';

const BASE = { DATABASE_URL: 'postgresql://u:p@host/db' };

describe('validarAmbiente: Blob Store em produção', () => {
  it('aceita a conexão nova da Vercel (BLOB_STORE_ID, sem read-write token)', () => {
    expect(() =>
      validarAmbiente({ ...BASE, VERCEL: '1', BLOB_STORE_ID: 'store_abc' }),
    ).not.toThrow();
  });

  it('aceita o read-write token', () => {
    expect(() =>
      validarAmbiente({
        ...BASE,
        NODE_ENV: 'production',
        BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_x',
      }),
    ).not.toThrow();
  });

  it('recusa produção sem nenhuma credencial do Blob', () => {
    expect(() => validarAmbiente({ ...BASE, VERCEL: '1' })).toThrow(/BLOB_STORE_ID/);
  });

  it('em desenvolvimento não exige o Blob (fotos na pasta local)', () => {
    expect(() => validarAmbiente({ ...BASE, NODE_ENV: 'development' })).not.toThrow();
  });
});
