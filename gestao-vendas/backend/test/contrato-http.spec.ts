/**
 * Contrato HTTP sem banco: sobe a app Nest inteira (prefixo, guard, ValidationPipe,
 * filtro de erros, multipart) com os services simulados, e confere o que o front espera
 * (httpClient.ts / httpRepositorios.ts). Roda junto com os testes unitários.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/configurar-app';
import { AuthService } from '../src/modules/auth/auth.service';
import { SessoesService } from '../src/modules/auth/sessoes.service';
import { ComissoesService } from '../src/modules/comissoes/comissoes.service';
import { ProdutosService } from '../src/modules/produtos/produtos.service';
import { RelatoriosService } from '../src/modules/relatorios/relatorios.service';
import { UsuariosService } from '../src/modules/usuarios/usuarios.service';
import { VendasService } from '../src/modules/vendas/vendas.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { GIF_1X1, PNG_1X1, SESSAO_ADMIN, SESSAO_VENDEDOR } from './fixtures';

const COOKIE_VALIDO = 'sessao=token-valido';
const COOKIE_ADMIN = 'sessao=token-admin';
const COOKIE_PROVISORIA = 'sessao=token-provisorio';
/** O que o guard anexa à requisição com COOKIE_VALIDO. */
const SESSAO = { ...SESSAO_VENDEDOR };

const SESSOES_VALIDAS: Record<string, object> = {
  'token-valido': SESSAO_VENDEDOR,
  'token-admin': SESSAO_ADMIN,
  'token-provisorio': { ...SESSAO_VENDEDOR, deveTrocarSenha: true },
};

describe('Contrato HTTP (sem banco)', () => {
  let app: NestExpressApplication;
  let http: App;

  const sessoes = {
    validar: jest.fn((token: string) =>
      Promise.resolve(
        SESSOES_VALIDAS[token] ? { ...SESSOES_VALIDAS[token], renovada: true } : null,
      ),
    ),
    criar: jest.fn(),
    encerrar: jest.fn(),
    encerrarOutras: jest.fn(),
  };
  const auth = {
    login: jest.fn(),
    logout: jest.fn(),
    perfil: jest.fn(),
    atualizarPerfil: jest.fn(),
    alterarSenha: jest.fn(),
  };
  const produtos = {
    listar: jest.fn(),
    criar: jest.fn(),
    atualizar: jest.fn(),
    desativar: jest.fn(),
  };
  const vendas = {
    listar: jest.fn(),
    registrar: jest.fn(),
    atualizar: jest.fn(),
    excluir: jest.fn(),
  };
  const comissoes = { alterarStatus: jest.fn() };
  const relatorios = { resumo: jest.fn() };
  const usuarios = {
    listar: jest.fn(),
    obter: jest.fn(),
    criar: jest.fn(),
    atualizar: jest.fn(),
    desativar: jest.fn(),
    redefinirSenha: jest.fn(),
  };

  const produtoValido = {
    nome: '  Notebook Dell Inspiron ',
    categoria: 'Informática',
    fornecedor: 'Dell',
    preco: 3500,
    percentualComissao: 5,
  };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $disconnect: jest.fn() })
      .overrideProvider(SessoesService)
      .useValue(sessoes)
      .overrideProvider(AuthService)
      .useValue(auth)
      .overrideProvider(ProdutosService)
      .useValue(produtos)
      .overrideProvider(VendasService)
      .useValue(vendas)
      .overrideProvider(ComissoesService)
      .useValue(comissoes)
      .overrideProvider(RelatoriosService)
      .useValue(relatorios)
      .overrideProvider(UsuariosService)
      .useValue(usuarios)
      .compile();
    app = modulo.createNestApplication<NestExpressApplication>({ logger: false });
    configurarApp(app);
    await app.init();
    http = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => jest.clearAllMocks());

  describe('sessão', () => {
    it('401 sem cookie, no formato { mensagem }', async () => {
      const res = await request(http).get('/api/produtos').expect(401);
      expect(res.body).toEqual({ mensagem: 'Sua sessão expirou. Entre novamente.' });
      expect(produtos.listar).not.toHaveBeenCalled();
    });

    it('401 com cookie de sessão vencida/desconhecida', async () => {
      await request(http).get('/api/vendas').set('Cookie', 'sessao=outro').expect(401);
    });

    it('com sessão válida responde e renova o cookie (HttpOnly, SameSite=Lax, 30 min)', async () => {
      produtos.listar.mockResolvedValue([]);
      const res = await request(http).get('/api/produtos').set('Cookie', COOKIE_VALIDO).expect(200);
      expect(res.body).toEqual([]);
      const cookie = String(res.headers['set-cookie']);
      expect(cookie).toContain('sessao=token-valido');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Max-Age=1800');
    });

    it('POST /api/login devolve o Usuario e grava o cookie', async () => {
      auth.login.mockResolvedValue({ usuario: { id: 1, nome: 'Bruno' }, token: 'novo-token' });
      const res = await request(http)
        .post('/api/login')
        .send({ login: ' admin ', senha: 'segredo' })
        .expect(200);
      expect(res.body).toEqual({ id: 1, nome: 'Bruno' });
      expect(auth.login).toHaveBeenCalledWith('admin', 'segredo');
      expect(String(res.headers['set-cookie'])).toMatch(/^sessao=novo-token;.*HttpOnly/);
    });

    it('POST /api/login sem login e senha: 400 com erro nos dois campos', async () => {
      const res = await request(http)
        .post('/api/login')
        .send({ login: ' ', senha: '' })
        .expect(400);
      expect(res.body).toEqual({
        mensagem: 'Dados inválidos',
        erros: expect.arrayContaining([
          { campo: 'login', mensagem: 'Informe seu login' },
          { campo: 'senha', mensagem: 'Informe sua senha' },
        ]),
      });
    });

    it('GET /api/usuario devolve o perfil da sessão', async () => {
      auth.perfil.mockResolvedValue({ id: 1, nome: 'Bruno' });
      await request(http)
        .get('/api/usuario')
        .set('Cookie', COOKIE_VALIDO)
        .expect(200, { id: 1, nome: 'Bruno' });
      expect(auth.perfil).toHaveBeenCalledWith(1);
    });

    it('senha provisória: 403 TROCA_DE_SENHA_OBRIGATORIA, menos no perfil e na troca de senha', async () => {
      const res = await request(http)
        .get('/api/vendas')
        .set('Cookie', COOKIE_PROVISORIA)
        .expect(403);
      expect(res.body).toEqual({
        codigo: 'TROCA_DE_SENHA_OBRIGATORIA',
        mensagem: 'Troque sua senha para continuar.',
      });
      expect(vendas.listar).not.toHaveBeenCalled();

      auth.perfil.mockResolvedValue({ id: 1 });
      await request(http).get('/api/usuario').set('Cookie', COOKIE_PROVISORIA).expect(200);
      await request(http)
        .put('/api/usuario/senha')
        .set('Cookie', COOKIE_PROVISORIA)
        .send({ senhaAtual: 'provisoria', novaSenha: 'nova-senha' })
        .expect(204);
    });

    it('POST /api/logout é público e apaga o cookie (204)', async () => {
      const res = await request(http).post('/api/logout').set('Cookie', COOKIE_VALIDO).expect(204);
      expect(auth.logout).toHaveBeenCalledWith('token-valido');
      expect(String(res.headers['set-cookie'])).toContain('sessao=;');
    });

    it('PUT /api/usuario e PUT /api/usuario/senha usam a sessão', async () => {
      auth.atualizarPerfil.mockResolvedValue({ id: 1, nome: 'Bruno E.' });
      await request(http)
        .put('/api/usuario')
        .set('Cookie', COOKIE_VALIDO)
        .send({ nome: '  Bruno E. ' })
        .expect(200, { id: 1, nome: 'Bruno E.' });
      expect(auth.atualizarPerfil).toHaveBeenCalledWith(1, 'Bruno E.');

      await request(http)
        .put('/api/usuario/senha')
        .set('Cookie', COOKIE_VALIDO)
        .send({ senhaAtual: 'antiga', novaSenha: 'nova-senha' })
        .expect(204);
      expect(auth.alterarSenha).toHaveBeenCalledWith(1, 7, {
        senhaAtual: 'antiga',
        novaSenha: 'nova-senha',
      });
    });

    it('nova senha curta: 400 no campo novaSenha', async () => {
      const res = await request(http)
        .put('/api/usuario/senha')
        .set('Cookie', COOKIE_VALIDO)
        .send({ senhaAtual: 'antiga', novaSenha: '123' })
        .expect(400);
      expect(res.body.erros).toEqual([
        { campo: 'novaSenha', mensagem: 'A nova senha deve ter pelo menos 6 caracteres' },
      ]);
    });
  });

  describe('produtos (multipart: partes "produto" e "foto")', () => {
    it('aceita a parte produto como Blob JSON (como o FormData do front envia)', async () => {
      produtos.criar.mockResolvedValue({ id: 1 });
      await request(http)
        .post('/api/produtos')
        .set('Cookie', COOKIE_VALIDO)
        .attach('produto', Buffer.from(JSON.stringify(produtoValido)), {
          filename: 'blob',
          contentType: 'application/json',
        })
        .attach('foto', PNG_1X1, { filename: 'foto.png', contentType: 'image/png' })
        .expect(201, { id: 1 });

      const [sessao, dados, foto] = produtos.criar.mock.calls[0];
      expect(sessao).toEqual(SESSAO);
      expect(dados).toEqual({ ...produtoValido, nome: 'Notebook Dell Inspiron' });
      expect(foto).toEqual({ conteudo: PNG_1X1, tipo: 'image/png', tamanho: PNG_1X1.length });
    });

    it('também aceita a parte produto como campo de texto', async () => {
      produtos.criar.mockResolvedValue({ id: 1 });
      await request(http)
        .post('/api/produtos')
        .set('Cookie', COOKIE_VALIDO)
        .field('produto', JSON.stringify(produtoValido))
        .attach('foto', PNG_1X1, { filename: 'foto.png', contentType: 'image/png' })
        .expect(201);
    });

    it('foto é obrigatória no POST', async () => {
      const res = await request(http)
        .post('/api/produtos')
        .set('Cookie', COOKIE_VALIDO)
        .field('produto', JSON.stringify(produtoValido))
        .expect(400);
      expect(res.body).toEqual({
        mensagem: 'Dados inválidos',
        erros: [{ campo: 'foto', mensagem: 'Escolha uma foto do produto' }],
      });
    });

    it('recusa foto que não é JPG, PNG ou WEBP', async () => {
      const res = await request(http)
        .post('/api/produtos')
        .set('Cookie', COOKIE_VALIDO)
        .field('produto', JSON.stringify(produtoValido))
        .attach('foto', GIF_1X1, { filename: 'a.gif', contentType: 'image/gif' })
        .expect(400);
      expect(res.body.erros).toEqual([
        { campo: 'foto', mensagem: 'Escolha uma imagem JPG, PNG ou WEBP' },
      ]);
    });

    it('recusa foto maior que 4 MB', async () => {
      const grande = Buffer.concat([PNG_1X1, Buffer.alloc(4 * 1024 * 1024)]);
      const res = await request(http)
        .post('/api/produtos')
        .set('Cookie', COOKIE_VALIDO)
        .field('produto', JSON.stringify(produtoValido))
        .attach('foto', grande, { filename: 'a.png', contentType: 'image/png' })
        .expect(400);
      expect(res.body.erros).toEqual([
        { campo: 'foto', mensagem: 'A foto deve ter no máximo 4 MB' },
      ]);
    });

    it('400 com um erro por campo, em português', async () => {
      const res = await request(http)
        .post('/api/produtos')
        .set('Cookie', COOKIE_VALIDO)
        .field(
          'produto',
          JSON.stringify({
            nome: '  ',
            categoria: 'x'.repeat(61),
            fornecedor: 'Dell',
            preco: 0,
            percentualComissao: 100.5,
            extra: 1,
          }),
        )
        .attach('foto', PNG_1X1, { filename: 'foto.png', contentType: 'image/png' })
        .expect(400);
      expect(res.body.mensagem).toBe('Dados inválidos');
      expect(res.body.erros).toEqual(
        expect.arrayContaining([
          { campo: 'nome', mensagem: 'Informe o nome do produto' },
          { campo: 'categoria', mensagem: 'Use no máximo 60 caracteres' },
          { campo: 'preco', mensagem: 'Informe um preço maior que zero' },
          { campo: 'percentualComissao', mensagem: 'O percentual deve ser no máximo 100' },
          { campo: 'extra', mensagem: 'Campo não permitido' },
        ]),
      );
      expect(produtos.criar).not.toHaveBeenCalled();
    });

    it('preço com mais de 2 casas', async () => {
      const res = await request(http)
        .put('/api/produtos/1')
        .set('Cookie', COOKIE_VALIDO)
        .field('produto', JSON.stringify({ ...produtoValido, preco: 10.999 }))
        .expect(400);
      expect(res.body.erros).toEqual([
        { campo: 'preco', mensagem: 'Use no máximo 2 casas decimais' },
      ]);
    });

    it('PUT sem foto mantém a atual (foto undefined)', async () => {
      produtos.atualizar.mockResolvedValue({ id: 1 });
      await request(http)
        .put('/api/produtos/1')
        .set('Cookie', COOKIE_VALIDO)
        .field('produto', JSON.stringify(produtoValido))
        .expect(200);
      expect(produtos.atualizar).toHaveBeenCalledWith(SESSAO, 1, expect.any(Object), undefined);
    });

    it('DELETE desativa e responde 204', async () => {
      await request(http).delete('/api/produtos/3').set('Cookie', COOKIE_VALIDO).expect(204);
      expect(produtos.desativar).toHaveBeenCalledWith(SESSAO, 3);
    });

    it('GET aceita os filtros busca, categoria, fornecedor, ativo e usuario', async () => {
      produtos.listar.mockResolvedValue([]);
      await request(http)
        .get(
          '/api/produtos?busca=note&categoria=Inform%C3%A1tica&fornecedor=Dell&ativo=true&usuario=2',
        )
        .set('Cookie', COOKIE_VALIDO)
        .expect(200);
      expect(produtos.listar).toHaveBeenCalledWith(SESSAO, {
        usuario: 2,
        busca: 'note',
        categoria: 'Informática',
        fornecedor: 'Dell',
        ativo: true,
      });
    });
  });

  describe('vendas, comissões e resumo', () => {
    const venda = { produtoId: 1, dataVenda: '2026-10-20', quantidade: 1, valorUnitario: 2500 };

    it('POST /api/vendas em JSON (sem foto)', async () => {
      vendas.registrar.mockResolvedValue({ id: 1 });
      await request(http)
        .post('/api/vendas')
        .set('Cookie', COOKIE_VALIDO)
        .send({ ...venda, statusComissao: 'RECEBIDA', observacao: '' })
        .expect(201, { id: 1 });
      expect(vendas.registrar).toHaveBeenCalledWith(
        SESSAO,
        { ...venda, statusComissao: 'RECEBIDA' },
        undefined,
      );
    });

    it('POST /api/vendas em multipart (partes venda e foto)', async () => {
      vendas.registrar.mockResolvedValue({ id: 1 });
      await request(http)
        .post('/api/vendas')
        .set('Cookie', COOKIE_VALIDO)
        .attach('venda', Buffer.from(JSON.stringify(venda)), {
          filename: 'blob',
          contentType: 'application/json',
        })
        .attach('foto', PNG_1X1, { filename: 'nota.png', contentType: 'image/png' })
        .expect(201);
      expect(vendas.registrar).toHaveBeenCalledWith(
        SESSAO,
        venda,
        expect.objectContaining({ tipo: 'image/png' }),
      );
    });

    it('POST /api/vendas inválida: erros por campo', async () => {
      const res = await request(http)
        .post('/api/vendas')
        .set('Cookie', COOKIE_VALIDO)
        .send({ dataVenda: '2026-13-01', quantidade: 1, valorUnitario: 0, statusComissao: 'PAGA' })
        .expect(400);
      expect(res.body.erros).toEqual(
        expect.arrayContaining([
          { campo: 'produtoId', mensagem: 'Escolha o produto vendido' },
          { campo: 'dataVenda', mensagem: 'Informe uma data válida' },
          { campo: 'valorUnitario', mensagem: 'Informe um valor maior que zero' },
          { campo: 'statusComissao', mensagem: 'Escolha Pendente ou Recebida' },
        ]),
      );
    });

    it('GET /api/vendas repassa os filtros de, ate, produto, fornecedor e status', async () => {
      vendas.listar.mockResolvedValue([]);
      await request(http)
        .get('/api/vendas?de=2026-10-01&ate=2026-10-31&produto=2&fornecedor=Dell&status=PENDENTE')
        .set('Cookie', COOKIE_VALIDO)
        .expect(200, []);
      expect(vendas.listar).toHaveBeenCalledWith(SESSAO, {
        de: '2026-10-01',
        ate: '2026-10-31',
        produto: 2,
        fornecedor: 'Dell',
        status: 'PENDENTE',
      });
    });

    it('GET /api/vendas com status inválido: 400', async () => {
      const res = await request(http)
        .get('/api/vendas?status=PAGA')
        .set('Cookie', COOKIE_VALIDO)
        .expect(400);
      expect(res.body.erros).toEqual([
        { campo: 'status', mensagem: 'Escolha Pendente ou Recebida' },
      ]);
    });

    it('PATCH /api/comissoes/{id}', async () => {
      comissoes.alterarStatus.mockResolvedValue({ id: 4, status: 'RECEBIDA' });
      await request(http)
        .patch('/api/comissoes/4')
        .set('Cookie', COOKIE_VALIDO)
        .send({ status: 'RECEBIDA', dataRecebimento: '2026-10-25' })
        .expect(200);
      expect(comissoes.alterarStatus).toHaveBeenCalledWith(SESSAO, 4, {
        status: 'RECEBIDA',
        dataRecebimento: '2026-10-25',
      });
    });

    it('id inválido na rota: 400', async () => {
      const res = await request(http)
        .patch('/api/comissoes/abc')
        .set('Cookie', COOKIE_VALIDO)
        .send({ status: 'PENDENTE' })
        .expect(400);
      expect(res.body).toEqual({ mensagem: 'Identificador inválido' });
    });

    it('GET /api/resumo?de&ate', async () => {
      const resumo = { totalPendente: 1, totalRecebido: 2, totalVendido: 3, quantidadeVendas: 1 };
      relatorios.resumo.mockResolvedValue(resumo);
      await request(http)
        .get('/api/resumo?de=2026-10-01&ate=2026-10-31&usuario=2')
        .set('Cookie', COOKIE_VALIDO)
        .expect(200, resumo);
      expect(relatorios.resumo).toHaveBeenCalledWith(SESSAO, {
        de: '2026-10-01',
        ate: '2026-10-31',
        usuario: 2,
      });
    });

    it('DELETE /api/vendas/{id}: 204', async () => {
      await request(http).delete('/api/vendas/9').set('Cookie', COOKIE_VALIDO).expect(204);
      expect(vendas.excluir).toHaveBeenCalledWith(SESSAO, 9);
    });
  });

  describe('usuários (só ADMIN)', () => {
    it('vendedor recebe 403 em /api/usuarios', async () => {
      const res = await request(http).get('/api/usuarios').set('Cookie', COOKIE_VALIDO).expect(403);
      expect(res.body).toEqual({ mensagem: 'Acesso restrito ao administrador.' });
      expect(usuarios.listar).not.toHaveBeenCalled();
    });

    it('admin lista com filtros', async () => {
      usuarios.listar.mockResolvedValue([]);
      await request(http)
        .get('/api/usuarios?busca=ana&papel=VENDEDOR&ativo=false')
        .set('Cookie', COOKIE_ADMIN)
        .expect(200, []);
      expect(usuarios.listar).toHaveBeenCalledWith({
        busca: 'ana',
        papel: 'VENDEDOR',
        ativo: false,
      });
    });

    it('POST normaliza o login e valida os campos', async () => {
      usuarios.criar.mockResolvedValue({ id: 2 });
      await request(http)
        .post('/api/usuarios')
        .set('Cookie', COOKIE_ADMIN)
        .send({ nome: ' Ana ', login: ' Ana.Souza ', papel: 'VENDEDOR', senha: 'provisoria' })
        .expect(201, { id: 2 });
      expect(usuarios.criar).toHaveBeenCalledWith({
        nome: 'Ana',
        login: 'ana.souza',
        papel: 'VENDEDOR',
        senha: 'provisoria',
      });

      const res = await request(http)
        .post('/api/usuarios')
        .set('Cookie', COOKIE_ADMIN)
        .send({ nome: 'A', login: 'jo ão', papel: 'CHEFE', senha: '123' })
        .expect(400);
      expect(res.body.erros).toEqual(
        expect.arrayContaining([
          { campo: 'nome', mensagem: 'Informe o nome (pelo menos 2 letras)' },
          {
            campo: 'login',
            mensagem:
              'Use de 3 a 40 caracteres: letras sem acento, números, ponto, hífen ou sublinhado',
          },
          { campo: 'papel', mensagem: 'Escolha o papel: ADMIN ou VENDEDOR' },
          { campo: 'senha', mensagem: 'A senha deve ter pelo menos 6 caracteres' },
        ]),
      );
    });

    it('PUT, DELETE e redefinição de senha repassam a sessão e o id', async () => {
      usuarios.atualizar.mockResolvedValue({ id: 2 });
      const dados = { nome: 'Ana', login: 'ana', papel: 'ADMIN', ativo: true };
      await request(http)
        .put('/api/usuarios/2')
        .set('Cookie', COOKIE_ADMIN)
        .send(dados)
        .expect(200);
      expect(usuarios.atualizar).toHaveBeenCalledWith(SESSAO_ADMIN, 2, dados);

      await request(http).delete('/api/usuarios/2').set('Cookie', COOKIE_ADMIN).expect(204);
      expect(usuarios.desativar).toHaveBeenCalledWith(SESSAO_ADMIN, 2);

      await request(http)
        .put('/api/usuarios/2/senha')
        .set('Cookie', COOKIE_ADMIN)
        .send({ novaSenha: 'nova-senha' })
        .expect(204);
      expect(usuarios.redefinirSenha).toHaveBeenCalledWith(2, 'nova-senha');
    });
  });

  describe('erros gerais', () => {
    it('JSON malformado: 400 com mensagem', async () => {
      const res = await request(http)
        .post('/api/login')
        .set('Content-Type', 'application/json')
        .send('{"senha":')
        .expect(400);
      expect(res.body).toEqual({ mensagem: 'O corpo da requisição não é um JSON válido' });
    });

    it('rota inexistente: 404 em português', async () => {
      const res = await request(http).get('/api/nada').set('Cookie', COOKIE_VALIDO).expect(404);
      expect(res.body).toEqual({ mensagem: 'Rota não encontrada' });
    });
  });
});
