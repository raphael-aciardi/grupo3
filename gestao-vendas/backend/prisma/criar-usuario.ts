/**
 * Cria um usuário direto no banco, perguntando os dados no terminal (npm run usuario:criar).
 * Serve para o primeiro acesso em produção ou para usuários de teste; no dia a dia, o
 * administrador cria os usuários pela tela Configurações > Usuários.
 *
 * O banco vem de DATABASE_URL: do .env desta pasta ou do arquivo indicado com --env
 * (caminho relativo a esta pasta). Para produção, da raiz do repositório:
 *   vercel env pull gestao-vendas/backend/.env.producao --environment production
 *   npm run usuario:criar:api -- --env .env.producao
 * e depois apague o .env.producao (ele tem as credenciais do banco; o .gitignore já o ignora).
 * A senha é digitada sem aparecer na tela e nunca é gravada em arquivo.
 */
import { PrismaClient } from '@prisma/client';
import { createInterface } from 'node:readline';
import { gerarHashSenha } from '../src/modules/auth/domain/senha';
import {
  normalizarLogin,
  PAPEIS,
  validarNovoUsuario,
  type PapelUsuario,
} from '../src/modules/usuarios/domain/regras-usuarios';

/** Lê respostas do terminal; com a entrada redirecionada (pipe), lê uma linha por pergunta. */
class Terminal {
  private linhasDoPipe?: AsyncIterator<string>;

  async perguntar(texto: string, opcoes: { oculto?: boolean } = {}): Promise<string> {
    process.stdout.write(texto);
    if (!process.stdin.isTTY) return this.proximaLinhaDoPipe();
    return this.lerDoTeclado(opcoes.oculto ?? false);
  }

  /** Leitura caractere a caractere, para poder esconder a senha. */
  private lerDoTeclado(oculto: boolean): Promise<string> {
    return new Promise((resolve, reject) => {
      const entrada = process.stdin;
      let valor = '';
      const encerrar = () => {
        entrada.off('data', aoDigitar);
        entrada.setRawMode(false);
        entrada.pause();
        process.stdout.write('\n');
      };
      const aoDigitar = (dados: string) => {
        for (const caractere of dados) {
          if (caractere === '\r' || caractere === '\n') {
            encerrar();
            resolve(valor);
            return;
          }
          if (caractere === '\u0003') {
            encerrar();
            reject(new Error('Cancelado.'));
            return;
          }
          if (caractere === '\u007f' || caractere === '\b') {
            if (valor.length > 0) {
              valor = valor.slice(0, -1);
              if (!oculto) process.stdout.write('\b \b');
            }
            continue;
          }
          valor += caractere;
          if (!oculto) process.stdout.write(caractere);
        }
      };
      entrada.setRawMode(true);
      entrada.setEncoding('utf8');
      entrada.resume();
      entrada.on('data', aoDigitar);
    });
  }

  private async proximaLinhaDoPipe(): Promise<string> {
    this.linhasDoPipe ??= createInterface({ input: process.stdin })[Symbol.asyncIterator]();
    const linha = await this.linhasDoPipe.next();
    process.stdout.write('\n');
    if (linha.done) throw new Error('A entrada terminou antes de todas as respostas.');
    return linha.value;
  }

  fechar(): void {
    void this.linhasDoPipe?.return?.();
  }
}

function carregarEnv(): void {
  const indice = process.argv.indexOf('--env');
  const arquivo = indice >= 0 ? process.argv[indice + 1] : undefined;
  if (indice >= 0 && !arquivo) throw new Error('Informe o arquivo depois de --env.');
  try {
    process.loadEnvFile(arquivo ?? '.env');
  } catch (erro) {
    // Sem .env padrão: usa só as variáveis do ambiente. Um arquivo pedido com --env tem de existir.
    if (arquivo) throw new Error(`Não consegui ler ${arquivo}: ${(erro as Error).message}`);
  }
}

/** Só o host e o banco, para a pessoa confirmar onde vai gravar (sem usuário nem senha). */
function descreverBanco(url: string): string {
  try {
    const { hostname, pathname } = new URL(url);
    return `${hostname}${pathname}`;
  } catch {
    return '(DATABASE_URL em formato desconhecido)';
  }
}

function simOuNao(resposta: string, padrao: boolean): boolean {
  const r = resposta.trim().toLowerCase();
  if (r === '') return padrao;
  return r === 's' || r === 'sim';
}

async function main(): Promise<void> {
  carregarEnv();
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('Defina DATABASE_URL (no .env desta pasta ou num arquivo passado com --env).');
  }

  const terminal = new Terminal();
  const prisma = new PrismaClient();
  try {
    console.log(`Banco: ${descreverBanco(url)}`);
    const totalUsuarios = await prisma.usuario.count();
    const primeiro = totalUsuarios === 0;
    console.log(
      primeiro
        ? 'Nenhum usuário cadastrado: este será o primeiro (administrador).'
        : `Usuários cadastrados: ${totalUsuarios}.`,
    );

    const nome = (await terminal.perguntar('Nome: ')).trim();
    const login = normalizarLogin(await terminal.perguntar('Login: '));

    let papel: PapelUsuario = 'ADMIN';
    if (!primeiro) {
      const resposta = (await terminal.perguntar('Papel (ADMIN/VENDEDOR) [VENDEDOR]: '))
        .trim()
        .toUpperCase();
      papel = resposta === '' ? 'VENDEDOR' : (resposta as PapelUsuario);
      if (!PAPEIS.includes(papel)) throw new Error('Papel inválido: use ADMIN ou VENDEDOR.');
    }

    const senha = await terminal.perguntar('Senha (não aparece na tela): ', { oculto: true });
    const confirmacao = await terminal.perguntar('Repita a senha: ', { oculto: true });
    if (senha !== confirmacao) throw new Error('As senhas não conferem.');

    const erros = validarNovoUsuario({ nome, login, senha });
    if (Object.keys(erros).length > 0) {
      throw new Error(
        Object.entries(erros)
          .map(([campo, mensagem]) => `${campo}: ${mensagem}`)
          .join('\n'),
      );
    }
    if (await prisma.usuario.findUnique({ where: { login } })) {
      throw new Error(`login: o login "${login}" já está em uso.`);
    }

    // O primeiro administrador escolhe a própria senha; os demais trocam no primeiro acesso.
    const deveTrocarSenha = simOuNao(
      await terminal.perguntar(
        `Exigir troca de senha no primeiro acesso? (s/n) [${primeiro ? 'n' : 's'}]: `,
      ),
      !primeiro,
    );

    const confirmado = simOuNao(
      await terminal.perguntar(
        `Criar ${papel} "${nome}" (login "${login}") em ${descreverBanco(url)}? (s/n) [n]: `,
      ),
      false,
    );
    if (!confirmado) {
      console.log('Nada foi criado.');
      return;
    }

    const usuario = await prisma.usuario.create({
      data: { nome, login, papel, deveTrocarSenha, senhaHash: await gerarHashSenha(senha) },
    });
    console.log(
      `Usuário criado (id ${usuario.id}): entre com o login "${usuario.login}".` +
        (deveTrocarSenha ? ' A senha terá de ser trocada no primeiro acesso.' : ''),
    );
  } finally {
    terminal.fechar();
    await prisma.$disconnect();
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
