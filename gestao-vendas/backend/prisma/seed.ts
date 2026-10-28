/**
 * Seed obrigatório: cria o usuário único (npx prisma db seed / npm run seed).
 * Senha vem de SENHA_INICIAL; o nome, de NOME_INICIAL (opcional).
 * Se o usuário já existir, não faz nada (não sobrescreve a senha trocada pelo cliente).
 */
import { PrismaClient } from '@prisma/client';
import { gerarHashSenha } from '../src/modules/auth/domain/senha';

const NOME_PADRAO = 'Bruno Esteves Moreira';

function carregarEnv(): void {
  try {
    process.loadEnvFile?.();
  } catch {
    // Sem .env: usa só as variáveis do ambiente (ex.: Vercel).
  }
}

async function main(): Promise<void> {
  carregarEnv();
  const prisma = new PrismaClient();
  try {
    const existente = await prisma.usuario.findFirst({ orderBy: { id: 'asc' } });
    if (existente) {
      console.log(`Usuário "${existente.nome}" já existe: nada a fazer.`);
      return;
    }
    const senha = process.env.SENHA_INICIAL ?? '';
    if (senha.length < 6) {
      throw new Error('Defina SENHA_INICIAL (mínimo de 6 caracteres) para criar o usuário.');
    }
    const nome = process.env.NOME_INICIAL?.trim() || NOME_PADRAO;
    await prisma.usuario.create({ data: { nome, senhaHash: await gerarHashSenha(senha) } });
    console.log(`Usuário "${nome}" criado. Entre com a senha definida em SENHA_INICIAL.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
