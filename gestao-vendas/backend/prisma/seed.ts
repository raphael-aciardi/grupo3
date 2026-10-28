/**
 * Seed obrigatório: cria o primeiro administrador (npx prisma db seed / npm run seed).
 * Login vem de LOGIN_INICIAL (padrão "admin"); senha, de SENHA_INICIAL; nome, de NOME_INICIAL.
 * Se já existir algum usuário, não faz nada (não sobrescreve a senha trocada pelo cliente).
 */
import { PrismaClient } from '@prisma/client';
import { gerarHashSenha } from '../src/modules/auth/domain/senha';
import {
  loginValido,
  MENSAGEM_FORMATO_LOGIN,
  normalizarLogin,
} from '../src/modules/usuarios/domain/regras-usuarios';

const NOME_PADRAO = 'Bruno Esteves Moreira';
const LOGIN_PADRAO = 'admin';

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
    const login = normalizarLogin(process.env.LOGIN_INICIAL || LOGIN_PADRAO);
    if (!loginValido(login)) {
      throw new Error(`LOGIN_INICIAL inválido. ${MENSAGEM_FORMATO_LOGIN}.`);
    }
    const nome = process.env.NOME_INICIAL?.trim() || NOME_PADRAO;
    await prisma.usuario.create({
      data: { nome, login, papel: 'ADMIN', senhaHash: await gerarHashSenha(senha) },
    });
    console.log(
      `Administrador "${nome}" criado. Entre com o login "${login}" e a senha de SENHA_INICIAL.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
