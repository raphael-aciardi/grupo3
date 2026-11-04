import type { Request } from 'express';
import { removerParametroDoRewrite } from './serverless';

type RequisicaoFalsa = Pick<Request, 'url'> & { query?: Record<string, unknown> };

describe('removerParametroDoRewrite', () => {
  it('tira ?caminho= da URL e mantém os outros parâmetros', () => {
    const req: RequisicaoFalsa = { url: '/api/resumo?de=2026-10-01&caminho=resumo&usuario=2' };
    removerParametroDoRewrite(req);
    expect(req.url).toBe('/api/resumo?de=2026-10-01&usuario=2');
  });

  it('tira o parâmetro também da query já interpretada pela Vercel', () => {
    const req: RequisicaoFalsa = {
      url: '/api/vendas?caminho=vendas',
      query: { caminho: 'vendas', status: 'PAGA' },
    };
    removerParametroDoRewrite(req);
    expect(req.url).toBe('/api/vendas');
    expect(req.query).toEqual({ status: 'PAGA' });
  });

  it('não mexe numa URL sem o parâmetro', () => {
    const req: RequisicaoFalsa = { url: '/api/usuario' };
    removerParametroDoRewrite(req);
    expect(req.url).toBe('/api/usuario');
  });
});
