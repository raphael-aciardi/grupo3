import express, { type Request } from 'express';
import { createServer, type IncomingMessage } from 'node:http';
import request from 'supertest';
import { parse } from 'node:url';
import { removerParametroDoRewrite } from './serverless';

type RequisicaoFalsa = Pick<Request, 'url'> & { query?: Record<string, unknown> };

/** Como o runtime da Vercel: req.query é um getter da própria requisição que guardou a URL. */
function definirQueryComoAVercel(req: IncomingMessage): void {
  const { url = '/' } = req;
  Object.defineProperty(req, 'query', {
    configurable: true,
    enumerable: true,
    get: () => parse(url, true).query,
  });
}

describe('removerParametroDoRewrite', () => {
  it('tira ?caminho= da URL e mantém os outros parâmetros', () => {
    const req: RequisicaoFalsa = { url: '/api/resumo?de=2026-10-01&caminho=resumo&usuario=2' };
    removerParametroDoRewrite(req);
    expect(req.url).toBe('/api/resumo?de=2026-10-01&usuario=2');
  });

  it('não mexe numa URL sem o parâmetro', () => {
    const req: RequisicaoFalsa = { url: '/api/usuario' };
    removerParametroDoRewrite(req);
    expect(req.url).toBe('/api/usuario');
  });

  it('com a query já definida pela Vercel, o Express recebe a query sem o parâmetro', async () => {
    const app = express();
    app.get('/api/vendas', (req, res) => {
      res.json(req.query);
    });
    const servidor = createServer((req, res) => {
      definirQueryComoAVercel(req);
      removerParametroDoRewrite(req as Request);
      app(req, res);
    });

    const resposta = await request(servidor).get('/api/vendas?status=PAGA&caminho=vendas');

    expect(resposta.body).toEqual({ status: 'PAGA' });
  });
});
