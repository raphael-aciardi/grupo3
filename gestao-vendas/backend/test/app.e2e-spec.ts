/**
 * Testes e2e contra um PostgreSQL REAL (ex.: branch de teste do Neon ou Postgres local).
 * Defina DATABASE_URL_TESTE (o banco é APAGADO a cada execução). Sem ela, a suíte é pulada.
 *
 *   DATABASE_URL_TESTE="postgresql://postgres:postgres@localhost:5432/gestao_vendas_teste" npm run test:e2e
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { execSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types';
import { GIF_1X1, PNG_1X1 } from './fixtures';

const URL_TESTE = process.env.DATABASE_URL_TESTE;
const SENHA = 'senha-de-teste';
const LOGIN = 'admin';

if (!URL_TESTE) {
  console.warn(
    '\n[e2e] DATABASE_URL_TESTE não definida: testes e2e PULADOS. ' +
      'Aponte para um banco PostgreSQL descartável para rodá-los.\n',
  );
}

const descrever = URL_TESTE ? describe : describe.skip;

descrever('API com banco real (e2e)', () => {
  let app: NestExpressApplication;
  let http: App;
  let cookie: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = URL_TESTE;
    process.env.DATABASE_URL_UNPOOLED = URL_TESTE;
    process.env.NODE_ENV = 'test';
    process.env.BLOB_READ_WRITE_TOKEN = '';
    process.env.BLOB_STORE_ID = '';
    process.env.PASTA_FOTOS_LOCAL = mkdtempSync(join(tmpdir(), 'gv-e2e-'));

    // Banco limpo com as migrations do projeto.
    execSync('npx prisma migrate reset --force --skip-seed --skip-generate', {
      stdio: 'inherit',
      env: { ...process.env },
    });

    // Importados só agora, para o ConfigModule ler as variáveis acima.
    const { AppModule } = await import('../src/app.module');
    const { configurarApp } = await import('../src/configurar-app');
    const { PrismaService } = await import('../src/prisma/prisma.service');
    const { gerarHashSenha } = await import('../src/modules/auth/domain/senha');

    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication<NestExpressApplication>({ logger: ['error'] });
    configurarApp(app);
    await app.init();
    http = app.getHttpServer();

    await app.get(PrismaService).usuario.create({
      data: { nome: 'Bruno', login: LOGIN, papel: 'ADMIN', senhaHash: await gerarHashSenha(SENHA) },
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('401 sem sessão', async () => {
    await request(http).get('/api/produtos').expect(401);
    await request(http).get('/api/vendas').expect(401);
    await request(http).get('/api/resumo').expect(401);
  });

  it('login ou senha errados: 401 com a mesma mensagem', async () => {
    const senhaErrada = await request(http)
      .post('/api/login')
      .send({ login: LOGIN, senha: 'errada' })
      .expect(401);
    const loginErrado = await request(http)
      .post('/api/login')
      .send({ login: 'ninguem', senha: SENHA })
      .expect(401);
    expect(loginErrado.body).toEqual(senhaErrada.body);
    expect(senhaErrada.body).toEqual({ mensagem: 'Login ou senha incorretos.' });
  });

  it('login com a senha certa abre a sessão', async () => {
    const res = await request(http)
      .post('/api/login')
      .send({ login: 'ADMIN', senha: SENHA })
      .expect(200);
    expect(res.body).toMatchObject({
      id: expect.any(Number),
      nome: 'Bruno',
      login: LOGIN,
      papel: 'ADMIN',
      deveTrocarSenha: false,
    });
    expect(res.body).not.toHaveProperty('senhaHash');
    cookie = String(res.headers['set-cookie']).split(';')[0];
    expect(cookie).toMatch(/^sessao=/);
  });

  let produtoId: number;
  let fotoProduto: string;

  it('cria produto com foto (multipart)', async () => {
    const res = await request(http)
      .post('/api/produtos')
      .set('Cookie', cookie)
      .attach(
        'produto',
        Buffer.from(
          JSON.stringify({
            nome: 'Notebook Dell Inspiron',
            categoria: 'Informática',
            fornecedor: 'Dell',
            preco: 2500,
            percentualComissao: 5,
          }),
        ),
        { filename: 'blob', contentType: 'application/json' },
      )
      .attach('foto', PNG_1X1, { filename: 'foto.png', contentType: 'image/png' })
      .expect(201);
    expect(res.body).toEqual({
      id: expect.any(Number),
      nome: 'Notebook Dell Inspiron',
      categoria: 'Informática',
      fornecedor: 'Dell',
      preco: 2500,
      percentualComissao: 5,
      fotoUrl: expect.stringMatching(/^\/api\/fotos-locais\/produtos-.+\.png$/),
      ativo: true,
      dono: { id: expect.any(Number), nome: 'Bruno' },
    });
    produtoId = res.body.id;
    fotoProduto = res.body.fotoUrl;
    await request(http)
      .get(fotoProduto)
      .expect(200)
      .expect('Content-Type', /image\/png/);
  });

  it('nome repetido (sem acento/maiúsculas) é 400 no campo nome', async () => {
    const res = await request(http)
      .post('/api/produtos')
      .set('Cookie', cookie)
      .field(
        'produto',
        JSON.stringify({
          nome: 'NOTEBOOK dell inspiron',
          categoria: 'Informática',
          fornecedor: 'Dell',
          preco: 1,
          percentualComissao: 1,
        }),
      )
      .attach('foto', PNG_1X1, { filename: 'foto.png', contentType: 'image/png' })
      .expect(400);
    expect(res.body.erros).toEqual([
      { campo: 'nome', mensagem: 'Já existe um produto com esse nome' },
    ]);
  });

  it('foto inválida é 400 no campo foto', async () => {
    await request(http)
      .put(`/api/produtos/${produtoId}`)
      .set('Cookie', cookie)
      .field(
        'produto',
        JSON.stringify({
          nome: 'Notebook Dell Inspiron',
          categoria: 'Informática',
          fornecedor: 'Dell',
          preco: 2500,
          percentualComissao: 5,
        }),
      )
      .attach('foto', GIF_1X1, { filename: 'a.gif', contentType: 'image/gif' })
      .expect(400);
  });

  let vendaId: number;
  let comissaoId: number;
  let vendaRecebidaId: number;

  it('registra venda e calcula a comissão (2.500,00 x 5% = 125,00)', async () => {
    const res = await request(http)
      .post('/api/vendas')
      .set('Cookie', cookie)
      .send({ produtoId, dataVenda: '2026-10-20', quantidade: 1, valorUnitario: 2500 })
      .expect(201);
    expect(res.body).toMatchObject({
      produtoId,
      dataVenda: '2026-10-20',
      quantidade: 1,
      valorUnitario: 2500,
      valorTotal: 2500,
      produtoNome: 'Notebook Dell Inspiron',
      produtoCategoria: 'Informática',
      produtoFornecedor: 'Dell',
      comissao: { percentual: 5, valor: 125, status: 'PENDENTE' },
    });
    expect(res.body.comissao).not.toHaveProperty('dataRecebimento');
    vendaId = res.body.id;
    comissaoId = res.body.comissao.id;
  });

  it('venda com statusComissao RECEBIDA e foto (multipart); arredondamento HALF_UP', async () => {
    const res = await request(http)
      .post('/api/vendas')
      .set('Cookie', cookie)
      .attach(
        'venda',
        Buffer.from(
          JSON.stringify({
            produtoId,
            dataVenda: '2026-09-15',
            quantidade: 1,
            valorUnitario: 10.05,
            statusComissao: 'RECEBIDA',
            observacao: 'Pago na hora',
          }),
        ),
        { filename: 'blob', contentType: 'application/json' },
      )
      .attach('foto', PNG_1X1, { filename: 'nota.png', contentType: 'image/png' })
      .expect(201);
    expect(res.body.comissao).toMatchObject({
      valor: 0.5, // 10,05 x 5% = 0,5025 -> 0,50
      status: 'RECEBIDA',
      dataRecebimento: '2026-09-15',
    });
    expect(res.body.observacao).toBe('Pago na hora');
    expect(res.body.fotoUrl).toMatch(/^\/api\/fotos-locais\/vendas-/);
    vendaRecebidaId = res.body.id;
  });

  it('lista vendas com filtros', async () => {
    const todas = await request(http).get('/api/vendas').set('Cookie', cookie).expect(200);
    expect(todas.body.map((v: { dataVenda: string }) => v.dataVenda)).toEqual([
      '2026-10-20',
      '2026-09-15',
    ]);
    const pendentes = await request(http)
      .get('/api/vendas?status=PENDENTE&fornecedor=DELL&de=2026-10-01&ate=2026-10-31')
      .set('Cookie', cookie)
      .expect(200);
    expect(pendentes.body).toHaveLength(1);
    const nenhuma = await request(http)
      .get('/api/vendas?fornecedor=Logitech')
      .set('Cookie', cookie)
      .expect(200);
    expect(nenhuma.body).toEqual([]);
  });

  it('editar venda recalcula com o percentual guardado, mesmo se o produto mudar', async () => {
    // O produto passa a pagar 10%...
    await request(http)
      .put(`/api/produtos/${produtoId}`)
      .set('Cookie', cookie)
      .field(
        'produto',
        JSON.stringify({
          nome: 'Notebook Dell Inspiron',
          categoria: 'Informática',
          fornecedor: 'Dell',
          preco: 2500,
          percentualComissao: 10,
        }),
      )
      .expect(200);
    // ...mas a venda antiga continua com 5%.
    const res = await request(http)
      .put(`/api/vendas/${vendaId}`)
      .set('Cookie', cookie)
      .send({ produtoId, dataVenda: '2026-10-20', quantidade: 1, valorUnitario: 3000 })
      .expect(200);
    expect(res.body.comissao).toMatchObject({ percentual: 5, valor: 150, status: 'PENDENTE' });
  });

  it('PATCH comissão: RECEBIDA exige data; PENDENTE apaga a data', async () => {
    const semData = await request(http)
      .patch(`/api/comissoes/${comissaoId}`)
      .set('Cookie', cookie)
      .send({ status: 'RECEBIDA' })
      .expect(400);
    expect(semData.body.erros).toEqual([
      { campo: 'dataRecebimento', mensagem: 'Informe a data de recebimento' },
    ]);

    const recebida = await request(http)
      .patch(`/api/comissoes/${comissaoId}`)
      .set('Cookie', cookie)
      .send({ status: 'RECEBIDA', dataRecebimento: '2026-10-25' })
      .expect(200);
    expect(recebida.body).toMatchObject({ status: 'RECEBIDA', dataRecebimento: '2026-10-25' });

    const resumo = await request(http)
      .get('/api/resumo?de=2026-09-01&ate=2026-10-31')
      .set('Cookie', cookie)
      .expect(200);
    expect(resumo.body).toEqual({
      totalPendente: 0,
      totalRecebido: 150.5,
      totalVendido: 3010.05,
      quantidadeVendas: 2,
    });

    const pendente = await request(http)
      .patch(`/api/comissoes/${comissaoId}`)
      .set('Cookie', cookie)
      .send({ status: 'PENDENTE' })
      .expect(200);
    expect(pendente.body).not.toHaveProperty('dataRecebimento');
  });

  it('404 para recursos inexistentes', async () => {
    await request(http)
      .patch('/api/comissoes/999999')
      .set('Cookie', cookie)
      .send({ status: 'PENDENTE' })
      .expect(404);
    await request(http).delete('/api/vendas/999999').set('Cookie', cookie).expect(404);
    await request(http).delete('/api/produtos/999999').set('Cookie', cookie).expect(404);
  });

  it('excluir venda apaga a comissão junto', async () => {
    await request(http).delete(`/api/vendas/${vendaId}`).set('Cookie', cookie).expect(204);
    await request(http)
      .patch(`/api/comissoes/${comissaoId}`)
      .set('Cookie', cookie)
      .send({ status: 'PENDENTE' })
      .expect(404);
  });

  it('DELETE produto desativa; venda com produto inativo é recusada', async () => {
    await request(http).delete(`/api/produtos/${produtoId}`).set('Cookie', cookie).expect(204);
    const lista = await request(http).get('/api/produtos').set('Cookie', cookie).expect(200);
    expect(lista.body[0]).toMatchObject({ id: produtoId, ativo: false });
    const res = await request(http)
      .post('/api/vendas')
      .set('Cookie', cookie)
      .send({ produtoId, dataVenda: '2026-10-21', quantidade: 1, valorUnitario: 100 })
      .expect(400);
    expect(res.body.erros).toEqual([{ campo: 'produtoId', mensagem: 'Escolha um produto ativo' }]);
  });

  describe('vários usuários: cada vendedor vê só os seus dados; o admin vê tudo', () => {
    let anaId: number;
    let cookieAna: string;
    let vendaAnaId: number;

    async function entrar(login: string, senha: string): Promise<string> {
      const res = await request(http).post('/api/login').send({ login, senha }).expect(200);
      return String(res.headers['set-cookie']).split(';')[0];
    }

    it('o admin cria um vendedor com senha provisória; login repetido é 400', async () => {
      const res = await request(http)
        .post('/api/usuarios')
        .set('Cookie', cookie)
        .send({ nome: 'Ana Souza', login: 'Ana', papel: 'VENDEDOR', senha: 'provisoria' })
        .expect(201);
      expect(res.body).toMatchObject({
        login: 'ana',
        papel: 'VENDEDOR',
        ativo: true,
        deveTrocarSenha: true,
      });
      anaId = res.body.id;

      const repetido = await request(http)
        .post('/api/usuarios')
        .set('Cookie', cookie)
        .send({ nome: 'Outra Ana', login: 'ana', papel: 'VENDEDOR', senha: 'provisoria' })
        .expect(400);
      expect(repetido.body.erros).toEqual([
        { campo: 'login', mensagem: 'Este login já está em uso' },
      ]);
    });

    it('o vendedor precisa trocar a senha provisória antes de usar o sistema', async () => {
      cookieAna = await entrar('ana', 'provisoria');
      const bloqueado = await request(http)
        .get('/api/produtos')
        .set('Cookie', cookieAna)
        .expect(403);
      expect(bloqueado.body.codigo).toBe('TROCA_DE_SENHA_OBRIGATORIA');
      await request(http)
        .put('/api/usuario/senha')
        .set('Cookie', cookieAna)
        .send({ senhaAtual: 'provisoria', novaSenha: 'senha-da-ana' })
        .expect(204);
      const perfil = await request(http).get('/api/usuario').set('Cookie', cookieAna).expect(200);
      expect(perfil.body).toMatchObject({ id: anaId, deveTrocarSenha: false });
    });

    it('o vendedor não vê nem altera os dados do admin', async () => {
      await request(http).get('/api/produtos').set('Cookie', cookieAna).expect(200, []);
      await request(http).get('/api/vendas').set('Cookie', cookieAna).expect(200, []);
      const resumo = await request(http).get('/api/resumo').set('Cookie', cookieAna).expect(200);
      expect(resumo.body).toMatchObject({ quantidadeVendas: 0, totalVendido: 0 });

      // Ids de outro usuário respondem como inexistentes.
      await request(http).delete(`/api/produtos/${produtoId}`).set('Cookie', cookieAna).expect(404);
      await request(http)
        .delete(`/api/vendas/${vendaRecebidaId}`)
        .set('Cookie', cookieAna)
        .expect(404);
      await request(http).get('/api/usuarios').set('Cookie', cookieAna).expect(403);
    });

    it('o vendedor cadastra e vende os próprios produtos, nunca os de outro', async () => {
      const produto = await request(http)
        .post('/api/produtos')
        .set('Cookie', cookieAna)
        .field(
          'produto',
          JSON.stringify({
            nome: 'Mouse Sem Fio',
            categoria: 'Informática',
            fornecedor: 'Logitech',
            preco: 250,
            percentualComissao: 4,
          }),
        )
        .attach('foto', PNG_1X1, { filename: 'foto.png', contentType: 'image/png' })
        .expect(201);
      expect(produto.body.dono).toEqual({ id: anaId, nome: 'Ana Souza' });

      const venda = await request(http)
        .post('/api/vendas')
        .set('Cookie', cookieAna)
        .send({
          produtoId: produto.body.id,
          dataVenda: '2026-10-22',
          quantidade: 1,
          valorUnitario: 250,
        })
        .expect(201);
      expect(venda.body.comissao).toMatchObject({ valor: 10 });
      vendaAnaId = venda.body.id;

      const comProdutoAlheio = await request(http)
        .post('/api/vendas')
        .set('Cookie', cookieAna)
        .send({ produtoId, dataVenda: '2026-10-22', quantidade: 1, valorUnitario: 1 })
        .expect(400);
      expect(comProdutoAlheio.body.erros).toEqual([
        { campo: 'produtoId', mensagem: 'Escolha um produto ativo' },
      ]);
    });

    it('o admin vê as vendas de todos e filtra por usuário, mas não altera as dos outros', async () => {
      const todas = await request(http).get('/api/vendas').set('Cookie', cookie).expect(200);
      expect(todas.body.map((v: { id: number }) => v.id)).toEqual(
        expect.arrayContaining([vendaAnaId, vendaRecebidaId]),
      );
      const daAna = await request(http)
        .get(`/api/vendas?usuario=${anaId}`)
        .set('Cookie', cookie)
        .expect(200);
      expect(daAna.body).toHaveLength(1);
      expect(daAna.body[0]).toMatchObject({
        id: vendaAnaId,
        dono: { id: anaId, nome: 'Ana Souza' },
      });

      const resumoAna = await request(http)
        .get(`/api/resumo?usuario=${anaId}`)
        .set('Cookie', cookie)
        .expect(200);
      expect(resumoAna.body).toMatchObject({ quantidadeVendas: 1, totalVendido: 250 });

      const alterar = await request(http)
        .delete(`/api/vendas/${vendaAnaId}`)
        .set('Cookie', cookie)
        .expect(403);
      expect(alterar.body).toEqual({ mensagem: 'Somente o dono pode alterar este registro.' });
    });

    it('o admin não se desativa; desativar o vendedor derruba a sessão dele na hora', async () => {
      const usuarios = await request(http).get('/api/usuarios').set('Cookie', cookie).expect(200);
      const admin = usuarios.body.find((u: { login: string }) => u.login === LOGIN);
      const proprio = await request(http)
        .delete(`/api/usuarios/${admin.id}`)
        .set('Cookie', cookie)
        .expect(400);
      expect(proprio.body.erros[0].campo).toBe('ativo');

      await request(http).delete(`/api/usuarios/${anaId}`).set('Cookie', cookie).expect(204);
      await request(http).get('/api/vendas').set('Cookie', cookieAna).expect(401);
      await request(http)
        .post('/api/login')
        .send({ login: 'ana', senha: 'senha-da-ana' })
        .expect(401);
    });
  });

  it('perfil, troca de senha e logout', async () => {
    await request(http)
      .put('/api/usuario')
      .set('Cookie', cookie)
      .send({ nome: 'Bruno Moreira' })
      .expect(200)
      .expect((res) => expect(res.body).toMatchObject({ id: 1, nome: 'Bruno Moreira' }));
    const errada = await request(http)
      .put('/api/usuario/senha')
      .set('Cookie', cookie)
      .send({ senhaAtual: 'nao-e-essa', novaSenha: 'outra-senha' })
      .expect(400);
    expect(errada.body.erros).toEqual([{ campo: 'senhaAtual', mensagem: 'Senha atual incorreta' }]);
    await request(http)
      .put('/api/usuario/senha')
      .set('Cookie', cookie)
      .send({ senhaAtual: SENHA, novaSenha: 'outra-senha' })
      .expect(204);
    await request(http).post('/api/logout').set('Cookie', cookie).expect(204);
    await request(http).get('/api/produtos').set('Cookie', cookie).expect(401);
    await request(http).post('/api/login').send({ login: LOGIN, senha: 'outra-senha' }).expect(200);
  });

  it('bloqueia por 5 minutos após 5 senhas erradas (contagem no banco)', async () => {
    for (let i = 0; i < 4; i++) {
      await request(http).post('/api/login').send({ login: LOGIN, senha: 'errada' }).expect(401);
    }
    const quinta = await request(http)
      .post('/api/login')
      .send({ login: LOGIN, senha: 'errada' })
      .expect(429);
    expect(quinta.body.mensagem).toContain('5 minutos');
    // Nem a senha certa entra durante o bloqueio.
    await request(http).post('/api/login').send({ login: LOGIN, senha: 'outra-senha' }).expect(429);
  });
});
