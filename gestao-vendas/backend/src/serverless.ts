import type { Request, Response } from 'express';
import { criarApp } from './criar-app';

type ManipuladorExpress = (req: Request, res: Response) => void;

/**
 * Parâmetro do rewrite "/api/:caminho*" do vercel.json. Como o destino ("/api") não o usa,
 * a Vercel o acrescenta à query (?caminho=...), e o ValidationPipe (forbidNonWhitelisted)
 * recusaria toda rota com filtros na query.
 */
export const PARAMETRO_DO_REWRITE = 'caminho';

/** Tira o parâmetro do rewrite da URL e da query já interpretada pela Vercel, se houver. */
export function removerParametroDoRewrite(req: Pick<Request, 'url'>): void {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.searchParams.has(PARAMETRO_DO_REWRITE)) {
    url.searchParams.delete(PARAMETRO_DO_REWRITE);
    req.url = `${url.pathname}${url.search}`;
  }
  // O runtime da Vercel define req.query na própria requisição (um getter que guardou a URL
  // original), escondendo o getter do Express 5, que lê req.url. Sem ele, a query sai da URL limpa.
  if (Object.hasOwn(req, 'query') && Reflect.deleteProperty(req, 'query')) return;
  const query = (req as { query?: unknown }).query;
  if (typeof query === 'object' && query !== null) {
    delete (query as Record<string, unknown>)[PARAMETRO_DO_REWRITE];
  }
}

/**
 * Função serverless da Vercel. A app Nest é criada na primeira chamada e
 * reaproveitada nas seguintes enquanto a instância estiver quente.
 */
let manipulador: Promise<ManipuladorExpress> | undefined;

async function iniciar(): Promise<ManipuladorExpress> {
  const app = await criarApp();
  await app.init();
  return app.getHttpAdapter().getInstance() as ManipuladorExpress;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  manipulador ??= iniciar().catch((erro: unknown) => {
    // Falhou ao subir (ex.: variável faltando): tenta de novo na próxima chamada.
    manipulador = undefined;
    throw erro;
  });
  const express = await manipulador;
  removerParametroDoRewrite(req);
  express(req, res);
}
