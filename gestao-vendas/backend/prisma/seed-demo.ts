/**
 * Seed OPCIONAL de demonstração (npm run seed:demo): os 5 produtos do protótipo e
 * algumas vendas dos últimos meses. Só roda com o catálogo vazio e depois do seed obrigatório.
 * Os 3 primeiros produtos ficam com o primeiro administrador; os 2 últimos, com um vendedor
 * de demonstração (login "vendedor.demo", senha de SENHA_INICIAL), para mostrar que cada
 * vendedor vê só os próprios dados.
 * As fotos são ilustrações SVG em data URL (não usam o Vercel Blob).
 */
import { Prisma, PrismaClient, type StatusComissao } from '@prisma/client';
import { paraDataBanco, paraISO } from '../src/common/util/datas';
import { gerarHashSenha } from '../src/modules/auth/domain/senha';
import {
  calcularComissao,
  calcularValorTotal,
  paraTextoMonetario,
} from '../src/modules/comissoes/domain/calculo-comissao';

interface ProdutoDemo {
  nome: string;
  categoria: string;
  fornecedor: string;
  preco: number;
  percentual: number;
  descricao?: string;
  cor: [string, string];
  /** true: produto do vendedor de demonstração. */
  doVendedor?: boolean;
}

const LOGIN_VENDEDOR_DEMO = 'vendedor.demo';

const PRODUTOS: ProdutoDemo[] = [
  {
    nome: 'Notebook Dell Inspiron',
    categoria: 'Informática',
    fornecedor: 'Dell',
    preco: 2500,
    percentual: 5,
    descricao: 'Notebook 15,6" com SSD de 512 GB.',
    cor: ['#dbeafe', '#1e3a8a'],
  },
  {
    nome: 'Mouse Sem Fio',
    categoria: 'Informática',
    fornecedor: 'Logitech',
    preco: 250,
    percentual: 5,
    cor: ['#dcfce7', '#14532d'],
  },
  {
    nome: 'Teclado Mecânico',
    categoria: 'Informática',
    fornecedor: 'Redragon',
    preco: 400,
    percentual: 5,
    descricao: 'Switches azuis, ABNT2.',
    cor: ['#ffedd5', '#7c2d12'],
  },
  {
    nome: 'Monitor 24"',
    categoria: 'Informática',
    fornecedor: 'AOC',
    preco: 1200,
    percentual: 5,
    cor: ['#ede9fe', '#4c1d95'],
    doVendedor: true,
  },
  {
    nome: 'Cadeira Gamer',
    categoria: 'Móveis',
    fornecedor: 'Flexform',
    preco: 800,
    percentual: 3,
    cor: ['#e2e8f0', '#1e293b'],
    doVendedor: true,
  },
];

function fotoSvg(nome: string, [fundo, frente]: [string, string]): string {
  const iniciais = nome
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">` +
    `<rect width="400" height="400" fill="${fundo}"/>` +
    `<circle cx="200" cy="200" r="120" fill="${frente}" opacity="0.18"/>` +
    `<text x="200" y="228" font-family="system-ui,sans-serif" font-size="96" font-weight="700" ` +
    `fill="${frente}" text-anchor="middle">${iniciais}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Data ISO `meses` meses atrás, no dia `dia` (limitado a 28). */
function dataRelativa(hoje: Date, meses: number, dia: number): string {
  return paraISO(
    new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth() - meses, Math.min(dia, 28))),
  );
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile?.();
  } catch {
    // sem .env
  }
  const prisma = new PrismaClient();
  try {
    if ((await prisma.produto.count()) > 0) {
      console.log('Já existem produtos cadastrados: o seed de demonstração não foi aplicado.');
      return;
    }
    const admin = await prisma.usuario.findFirst({
      where: { papel: 'ADMIN', ativo: true },
      orderBy: { id: 'asc' },
    });
    if (!admin) throw new Error('Nenhum administrador cadastrado: rode "npm run seed" antes.');
    const senha = process.env.SENHA_INICIAL ?? '';
    if (senha.length < 6) {
      throw new Error(
        'Defina SENHA_INICIAL (mínimo de 6 caracteres) para o vendedor de demonstração.',
      );
    }
    const vendedor = await prisma.usuario.upsert({
      where: { login: LOGIN_VENDEDOR_DEMO },
      update: {},
      create: {
        nome: 'Vendedor de Demonstração',
        login: LOGIN_VENDEDOR_DEMO,
        papel: 'VENDEDOR',
        senhaHash: await gerarHashSenha(senha),
      },
    });

    const criados = [];
    for (const p of PRODUTOS) {
      criados.push(
        await prisma.produto.create({
          data: {
            usuarioId: p.doVendedor ? vendedor.id : admin.id,
            nome: p.nome,
            categoria: p.categoria,
            fornecedor: p.fornecedor,
            descricao: p.descricao ?? null,
            preco: new Prisma.Decimal(p.preco),
            percentualComissao: new Prisma.Decimal(p.percentual),
            fotoUrl: fotoSvg(p.nome, p.cor),
          },
        }),
      );
    }

    // [meses atrás, dia, índice do produto, valor, recebida?]
    const hoje = new Date();
    const vendas: Array<[number, number, number, number, boolean]> = [
      [5, 5, 4, 800, true],
      [5, 9, 1, 250, false],
      [4, 7, 3, 1200, true],
      [4, 12, 0, 2500, true],
      [3, 8, 2, 400, true],
      [3, 20, 0, 2450, false],
      [2, 3, 4, 820, true],
      [2, 15, 3, 1180, false],
      [1, 10, 0, 2600, true],
      [1, 22, 2, 420, false],
      [0, 2, 1, 260, false],
      [0, 5, 0, 2550, false],
    ];
    for (const [meses, dia, indice, valor, recebida] of vendas) {
      const produto = criados[indice];
      const dataVenda = dataRelativa(hoje, meses, dia);
      const status: StatusComissao = recebida ? 'RECEBIDA' : 'PENDENTE';
      await prisma.$transaction(async (tx) => {
        const venda = await tx.venda.create({
          data: {
            usuarioId: produto.usuarioId,
            produtoId: produto.id,
            dataVenda: paraDataBanco(dataVenda),
            quantidade: 1,
            valorUnitario: new Prisma.Decimal(valor),
            valorTotal: paraTextoMonetario(calcularValorTotal(1, valor)),
          },
        });
        await tx.comissao.create({
          data: {
            vendaId: venda.id,
            percentual: produto.percentualComissao,
            valor: paraTextoMonetario(calcularComissao(1, valor, produto.percentualComissao)),
            status,
            dataRecebimento: recebida ? paraDataBanco(dataVenda) : null,
          },
        });
      });
    }
    console.log(
      `Demonstração criada: ${criados.length} produtos e ${vendas.length} vendas ` +
        `(vendedor "${LOGIN_VENDEDOR_DEMO}" com a senha de SENHA_INICIAL).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
