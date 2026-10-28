import { detectarTipoImagem, FOTO_TAMANHO_MAXIMO, MENSAGENS_FOTO, validarFoto } from './foto';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from('WEBPVP8 '),
]);

describe('foto', () => {
  it('reconhece JPG, PNG e WEBP pela assinatura', () => {
    expect(detectarTipoImagem(PNG_1X1)).toBe('image/png');
    expect(detectarTipoImagem(JPEG)).toBe('image/jpeg');
    expect(detectarTipoImagem(WEBP)).toBe('image/webp');
    expect(detectarTipoImagem(Buffer.from('GIF89a'))).toBeNull();
  });

  it('aceita imagem válida', () => {
    expect(
      validarFoto({ mimetype: 'image/png', size: PNG_1X1.length, buffer: PNG_1X1 }),
    ).toBeNull();
  });

  it('recusa outro tipo, mesmo com cabeçalho de imagem', () => {
    expect(validarFoto({ mimetype: 'image/gif', size: 10, buffer: PNG_1X1 })).toBe(
      MENSAGENS_FOTO.tipo,
    );
    expect(validarFoto({ mimetype: 'image/png', size: 10, buffer: Buffer.from('<svg>') })).toBe(
      MENSAGENS_FOTO.tipo,
    );
  });

  it('recusa acima de 4 MB', () => {
    expect(
      validarFoto({ mimetype: 'image/png', size: FOTO_TAMANHO_MAXIMO + 1, buffer: PNG_1X1 }),
    ).toBe(MENSAGENS_FOTO.tamanho);
  });
});
