import { del, put } from '@vercel/blob';
import { VercelBlobArmazenamento } from './vercel-blob.armazenamento';

jest.mock('@vercel/blob', () => ({
  put: jest
    .fn()
    .mockResolvedValue({ url: 'https://abc.public.blob.vercel-storage.com/produtos/x.png' }),
  del: jest.fn().mockResolvedValue(undefined),
}));

const foto = { conteudo: Buffer.from('png'), tipo: 'image/png' as const };
const URL_BLOB = 'https://abc.public.blob.vercel-storage.com/produtos/x.png';

describe('VercelBlobArmazenamento', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sem token, não passa token ao SDK (ele usa OIDC + BLOB_STORE_ID)', async () => {
    const armazenamento = new VercelBlobArmazenamento(undefined);
    await armazenamento.salvar(foto as never, 'produtos');
    await armazenamento.remover(URL_BLOB);

    const opcoesPut = (put as jest.Mock).mock.calls[0][2] as Record<string, unknown>;
    expect(opcoesPut).not.toHaveProperty('token');
    expect(opcoesPut).toMatchObject({ access: 'public', contentType: 'image/png' });
    expect(del).toHaveBeenCalledWith(URL_BLOB, {});
  });

  it('com read-write token, repassa o token', async () => {
    const armazenamento = new VercelBlobArmazenamento('vercel_blob_rw_x');
    await armazenamento.salvar(foto as never, 'produtos');
    await armazenamento.remover(URL_BLOB);

    expect((put as jest.Mock).mock.calls[0][2]).toMatchObject({ token: 'vercel_blob_rw_x' });
    expect(del).toHaveBeenCalledWith(URL_BLOB, { token: 'vercel_blob_rw_x' });
  });
});
