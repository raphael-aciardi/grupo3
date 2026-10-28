# Back-end — Sistema de Gestão de Vendas e Comissões

API REST em **NestJS 11 + Prisma 6 + PostgreSQL (Neon)**, com fotos no **Vercel Blob**.
Segue o SDD (seções 5 a 8) e o contrato que o front usa em
`frontend/src/infrastructure/http/httpRepositorios.ts`.

## Estrutura

```
backend/
  prisma/
    schema.prisma              usuario, sessao, produto, venda, comissao
    migrations/                Prisma Migrate (inclui CHECKs do SDD)
    seed.ts                    cria o usuário único (SENHA_INICIAL)
    seed-demo.ts               opcional: 5 produtos do protótipo + vendas
  src/
    main.ts                    servidor local (porta 3000)
    serverless.ts              handler da função da Vercel (reaproveita a app)
    criar-app.ts / configurar-app.ts   prefixo /api, cookies, ValidationPipe, filtro, Swagger
    config/                    variáveis de ambiente validadas (ConfigModule)
    common/                    decorators (@Publico, @UsuarioAtual), filtro de erros,
                               validação, multipart/foto, pipes, utilitários
    prisma/                    PrismaModule (global) + PrismaService
    modules/
      auth/                    login só com senha, logout, perfil, senha, sessão no banco, guard global
      produtos/                CRUD (DELETE desativa), foto obrigatória
      vendas/                  registro/edição/exclusão + comissão na mesma transação
      comissoes/               PATCH de status; domain/ com o cálculo (decimal exato, HALF_UP)
      relatorios/              GET /resumo
      armazenamento/           porta ARMAZENAMENTO_FOTOS: Vercel Blob ou pasta local (só dev)
  test/
    contrato-http.spec.ts      contrato HTTP com services simulados (roda no `npm test`)
    app.e2e-spec.ts            e2e com banco real (precisa de DATABASE_URL_TESTE)
```

## Rotas (prefixo `/api`)

| Método | Rota | Corpo / query | Resposta |
|---|---|---|---|
| POST | `/login` | `{ senha }` | `200 Usuario { id, nome }` + cookie `sessao`; `401` senha incorreta; `429` bloqueado |
| POST | `/logout` | — | `204` (público; apaga o cookie) |
| PUT | `/usuario` | `{ nome }` | `200 Usuario` |
| PUT | `/usuario/senha` | `{ senhaAtual, novaSenha }` | `204` (encerra as outras sessões) |
| GET | `/produtos` | `?busca&categoria&fornecedor&ativo` | `200 Produto[]` |
| POST | `/produtos` | multipart: `produto` (JSON) + `foto` (obrigatória) | `201 Produto` |
| PUT | `/produtos/{id}` | multipart: `produto` + `foto` (opcional) | `200 Produto` |
| DELETE | `/produtos/{id}` | — | `204` (desativa) |
| GET | `/vendas` | `?de&ate&produto&fornecedor&status` | `200 VendaDetalhada[]` (mais recentes primeiro) |
| POST | `/vendas` | JSON, ou multipart `venda` + `foto` | `201 VendaDetalhada` |
| PUT | `/vendas/{id}` | JSON, ou multipart `venda` + `foto` | `200 VendaDetalhada` |
| DELETE | `/vendas/{id}` | — | `204` (comissão em cascata) |
| PATCH | `/comissoes/{id}` | `{ status, dataRecebimento? }` | `200 Comissao` |
| GET | `/resumo` | `?de&ate` | `200 { totalPendente, totalRecebido, totalVendido, quantidadeVendas }` |

Swagger (fora de produção): `http://localhost:3000/api/docs`.

**Erros**: sempre `{ "mensagem": "..." }`. Validação (400):
`{ "mensagem": "Dados inválidos", "erros": [{ "campo": "preco", "mensagem": "Informe um preço maior que zero" }] }`
— formato lido por `extrairErrosDeCampo` do front. Nome de produto repetido também é 400 no campo
`nome` (igual ao mock do front, que mostra o erro ao lado do campo).

## Regras principais

- **Comissão** = quantidade × valorUnitário × percentual / 100, em 2 casas, **meio para cima**,
  com `decimal.js` (sem ponto flutuante). Percentual copiado do produto na criação; na edição
  recalcula com o percentual guardado. Venda + comissão na mesma `prisma.$transaction`.
- `statusComissao: RECEBIDA` no POST → `dataRecebimento = dataVenda`. PATCH `RECEBIDA` exige data;
  `PENDENTE` apaga a data.
- **Sessão**: token aleatório no cookie `sessao` (HttpOnly, SameSite=Lax, Secure em produção);
  o banco guarda só o SHA-256 (tabela `sessao`). Expira após 30 min sem uso (renovação deslizante,
  gravada no máximo 1×/min).
- **Bloqueio**: 5 senhas erradas seguidas → 5 minutos de bloqueio (`429`), contagem na tabela `usuario`.
- **Fotos**: JPG/PNG/WEBP até 4 MB (abaixo do limite de 4,5 MB por requisição das funções da Vercel), conferidas pelo tipo declarado **e** pela assinatura do arquivo;
  nome gerado (UUID); a antiga é apagada ao trocar.

## Variáveis de ambiente

Copie `.env.example` para `.env`:

| Variável | Uso |
|---|---|
| `DATABASE_URL` | conexão em pool (Neon: host `-pooler`) usada pela API |
| `DATABASE_URL_UNPOOLED` | conexão direta usada pelo Prisma Migrate (localmente pode ser igual à `DATABASE_URL`) |
| `BLOB_STORE_ID` | Vercel Blob pela conexão nova da Vercel (autentica com o token OIDC da função). Em produção é preciso esta **ou** a `BLOB_READ_WRITE_TOKEN` |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob pelo token clássico. Sem nenhuma das duas em dev, fotos vão para a pasta temporária e são servidas em `/api/fotos-locais/...` |
| `SENHA_INICIAL` / `NOME_INICIAL` | usadas só pelo seed |
| `NODE_ENV`, `PORT` | `development` / `3000` por padrão |
| `DATABASE_URL_TESTE` | banco descartável para `npm run test:e2e` |
| `CORS_ORIGEM` | opcional (front e API ficam no mesmo domínio) |

## Rodar localmente

Requer Node 20+.

```bash
cd gestao-vendas/backend
npm install                    # também roda "prisma generate"
cp .env.example .env           # e preencha
npx prisma migrate deploy      # aplica as migrations (ou: npm run prisma:migrate em dev)
npm run seed                   # cria o usuário com SENHA_INICIAL
npm run seed:demo              # opcional: produtos do protótipo e vendas
npm run start:dev              # http://localhost:3000/api
```

No front, use a API real com `VITE_USE_MOCK=false` (o proxy do Vite manda `/api` para a porta 3000):

```bash
cd gestao-vendas/frontend && VITE_USE_MOCK=false npm run dev
```

Da raiz do projeto: `npm run dev:api`, `npm run build:api`, `npm run test:api`, `npm run lint:api`,
`npm run seed:api`.

**Com Neon**: crie um branch de desenvolvimento e use a URL com `-pooler` em `DATABASE_URL` e a
direta em `DATABASE_URL_UNPOOLED` (ambas com `?sslmode=require`).

**Sem Neon (PostgreSQL local)**: qualquer PostgreSQL 14+ serve, por exemplo com Docker:

```bash
docker run -d --name gv-postgres -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16
# .env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/gestao_vendas"
DATABASE_URL_UNPOOLED="postgresql://postgres:postgres@localhost:5432/gestao_vendas"
DATABASE_URL_TESTE="postgresql://postgres:postgres@localhost:5432/gestao_vendas_teste"
```

## Testes

```bash
npm test            # unitários (regras, services com Prisma simulado) + contrato HTTP, sem banco
npm run test:e2e    # e2e com banco real; é pulado com aviso se DATABASE_URL_TESTE não existir
npm run lint
npm run build
```

O e2e roda `prisma migrate reset` no banco de `DATABASE_URL_TESTE` (apaga tudo) e percorre:
login → produto com foto → venda → listagem com filtros → edição → marcar recebida → resumo →
exclusão → bloqueio por senha errada.

## Deploy na Vercel

O projeto da Vercel usa como **Root Directory a pasta `gestao-vendas/`** (que tem `frontend/`,
`backend/`, `api/` e `vercel.json`):

- `vercel.json` instala os dois projetos, roda `npm --prefix backend run vercel-build`
  (`prisma generate` + `prisma migrate deploy` + `nest build`) e depois o build do front;
  publica `frontend/dist` como site estático;
- `api/index.js` é a função serverless: carrega `backend/dist/serverless.js`, que cria a app
  Nest na primeira chamada e a reaproveita nas seguintes;
- `/api/*` é reescrito para a função; o resto cai no `index.html` do SPA (React Router).

Passos:

1. Importe o repositório na Vercel, defina o Root Directory `gestao-vendas` e o preset **Other**
   (o `vercel.json` define instalação, build e saída; deixe as sobrescritas desligadas).
2. Adicione a integração **Neon** (Storage → Create Database) com **Custom Prefix `DATABASE`**:
   ela cria `DATABASE_URL` (pool) e `DATABASE_URL_UNPOOLED` (direta), as duas variáveis que o
   Prisma lê, sem nenhuma configuração manual. Marque "Create database branch" só para **Preview**.
3. Crie um **Blob Store** (Storage → Blob) ligado ao projeto. A conexão atual da Vercel cria
   `BLOB_STORE_ID` (e `BLOB_WEBHOOK_PUBLIC_KEY`, não usada aqui); a API autentica com o token OIDC
   da função. Se o projeto tiver `BLOB_READ_WRITE_TOKEN`, ele também funciona.
4. Não defina `NODE_ENV=production` no painel (o `npm ci` do build pularia as devDependencies);
   na Vercel (`VERCEL=1`) a API já se comporta como produção (cookie `Secure`, Swagger desligado,
   Blob obrigatório). Para criar o usuário, rode o seed
   uma vez a partir da sua máquina apontando para o banco de produção:
   `DATABASE_URL=... DATABASE_URL_UNPOOLED=... SENHA_INICIAL=... npm run seed` (depois apague `SENHA_INICIAL`).
5. Faça o deploy. O front usa a API em `/api` (mesmo domínio, cookie sem CORS).

> As migrations rodam no build. Se usar Preview Deployments, dê a eles um branch próprio do Neon
> (a integração da Vercel faz isso), para não migrar o banco de produção a partir de um preview.
