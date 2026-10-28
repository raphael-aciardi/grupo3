import type { Request, Response } from 'express';
import { criarApp } from './criar-app';

type ManipuladorExpress = (req: Request, res: Response) => void;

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
  express(req, res);
}
