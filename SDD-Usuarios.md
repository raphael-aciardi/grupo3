# SDD — Módulo de Usuários (back-end)

Software Design Document · versão 1.0 (rascunho) de 27/10/2026
Complementa o [SDD do Sistema de Gestão de Vendas](SDD-Sistema-de-Gestao-de-Vendas.txt) (versão de 26/10/2026).

---

## 1. Introdução

Este SDD define como o back-end NestJS passa de **usuário único** (acesso só por senha) para **vários usuários**, com login e senha, dois papéis (Administrador e Vendedor) e dados separados por vendedor.

**Escopo.** Back-end: modelo de dados, migration, autenticação, novo módulo `usuarios`, isolamento dos dados nos módulos existentes e testes. A seção 9 resume o que o front-end precisa mudar, mas as telas ficam para um SDD próprio.

**Fora do escopo:** cadastro aberto (auto-registro), recuperação de senha por e-mail, login social/SSO, permissões configuráveis por tela e várias empresas (multi-tenant).

**Definições.**
- **Usuário:** pessoa com acesso ao sistema, identificada por um *login*.
- **Papel:** `ADMIN` ou `VENDEDOR`; define o que o usuário pode ver e fazer.
- **Dono:** o usuário a quem um produto, uma venda e a comissão dela pertencem.
- **Escopo de dados:** o conjunto de registros que uma requisição pode ler ou alterar.

## 2. Situação atual e motivação

Hoje (ver `auth.service.ts`):
- a tabela `usuario` tem uma única linha, e o login usa `findFirst` com só `{ senha }`;
- `produto`, `venda` e `comissao` não têm dono, então qualquer sessão vê tudo;
- a sessão (`SessaoAtual`) leva só `sessaoId` e `usuarioId`.

O objetivo é que vários vendedores usem o mesmo sistema, cada um vendo apenas os próprios produtos, vendas e comissões, e que um administrador gerencie as contas e consiga **visualizar os dados de todos**.

## 3. Requisitos

### Requisitos funcionais (novos ou alterados)

| ID | Requisito | Prioridade |
|----|-----------|------------|
| RF01 (alterado) | Acesso com **login e senha** (antes: só senha) | Alta |
| RF02 (alterado) | Sair, trocar a própria senha e editar o próprio nome; consultar o próprio perfil | Alta |
| RF13 | O administrador cadastra, lista, edita, desativa e reativa usuários e define o papel de cada um | Alta |
| RF14 | O administrador redefine a senha de um usuário (senha provisória, que deve ser trocada no próximo acesso) | Alta |
| RF15 | O vendedor vê e altera **somente** os próprios produtos, vendas, comissões e relatórios | Alta |
| RF16 | O administrador **visualiza os dados de todos** os usuários, com filtro opcional por usuário | Alta |
| RF17 | O administrador também pode ter os próprios produtos e vendas, como um vendedor | Média |

### Requisitos não funcionais

| ID | Requisito | Critério de aceite |
|----|-----------|--------------------|
| RNF01 (ampliado) | Segurança | A mensagem de login errado não revela se o login existe; um vendedor nunca recebe dados de outro (testado por e2e); rota de admin responde 403 para vendedor |
| RNF07 | Integridade | Sempre existe pelo menos 1 administrador ativo; usuários nunca são apagados, só desativados |
| RNF08 | Compatibilidade | A migration preserva todos os dados atuais: eles passam a pertencer ao usuário que já existe, que vira administrador |
| RNF04 (mantido) | Desempenho | Consultas filtradas por usuário usam índices (`usuario_id`); telas continuam abrindo em menos de 2 s com 5.000 vendas |

## 4. Papéis e matriz de permissões

| Ação | VENDEDOR | ADMIN |
|------|----------|-------|
| Entrar, sair, ver/editar o próprio perfil, trocar a própria senha | ✅ | ✅ |
| Listar/consultar produtos, vendas, comissões e resumo | Só os próprios | **Todos** (filtro `usuario` opcional) |
| Criar produto ou venda | Para si | Para si |
| Editar/desativar produto, editar/excluir venda, mudar status da comissão | Só os próprios | Só os próprios (nos de outros: **403**) |
| Gerenciar usuários (`/api/usuarios`) | ❌ 403 | ✅ |

Regras de resposta:
- **Vendedor** acessando um recurso de outro usuário recebe **404** (como se não existisse), para não revelar que o id existe.
- **Admin** acessando um recurso de outro usuário: leitura liberada; alteração responde **403** `"Somente o dono pode alterar este registro."`. A escolha de deixar o admin só olhar os dados dos outros, sem alterá-los, está na seção 11.

## 5. Modelo de dados

### 5.1 Alterações no `schema.prisma`

```prisma
enum Papel {
  ADMIN
  VENDEDOR
}

/// Usuários do sistema (login + senha).
model Usuario {
  id               Int       @id @default(autoincrement())
  nome             String
  /// Minúsculo, único; usado no login.
  login            String    @unique
  senhaHash        String    @map("senha_hash")
  papel            Papel     @default(VENDEDOR)
  /// Desativado em vez de apagado (o usuário pode ter vendas).
  ativo            Boolean   @default(true)
  /// true após criação ou redefinição pelo admin: exige trocar a senha.
  deveTrocarSenha  Boolean   @default(false) @map("deve_trocar_senha")
  tentativasFalhas Int       @default(0) @map("tentativas_falhas")
  bloqueadoAte     DateTime? @map("bloqueado_ate") @db.Timestamptz(3)
  criadoEm         DateTime  @default(now()) @map("criado_em") @db.Timestamptz(3)
  atualizadoEm     DateTime  @updatedAt @map("atualizado_em") @db.Timestamptz(3)
  sessoes          Sessao[]
  produtos         Produto[]
  vendas           Venda[]

  @@map("usuario")
}

model Produto {
  // ...campos atuais
  usuarioId Int     @map("usuario_id")
  usuario   Usuario @relation(fields: [usuarioId], references: [id], onDelete: Restrict)

  @@index([usuarioId, ativo])
}

model Venda {
  // ...campos atuais
  /// Sempre igual a produto.usuarioId (garantido no service).
  usuarioId Int     @map("usuario_id")
  usuario   Usuario @relation(fields: [usuarioId], references: [id], onDelete: Restrict)

  @@index([usuarioId, dataVenda])
}
```

A `comissao` **não** ganha coluna: o dono é o da venda (`venda.usuarioId`), e a relação 1:1 já existe.

A `venda` guarda `usuario_id` mesmo podendo chegar ao dono pelo produto. Assim os filtros, o resumo e os índices não precisam de *join* com `produto`. Em troca, o service garante que `venda.usuarioId === produto.usuarioId`.

### 5.2 Tabela `usuario` (nova versão)

| Campo | Tipo | Regra |
|-------|------|-------|
| id | INTEGER (identity) | Chave primária |
| nome | TEXT | Obrigatório, 2 a 80 caracteres |
| login | TEXT UNIQUE | 3 a 40 caracteres `[a-z0-9._-]`, guardado em minúsculas |
| senha_hash | TEXT | bcrypt (custo 12, como hoje) |
| papel | ENUM `Papel` | `ADMIN` ou `VENDEDOR` |
| ativo | BOOLEAN | Usuário desativado não entra; os dados dele ficam |
| deve_trocar_senha | BOOLEAN | Ligado na criação e na redefinição de senha pelo admin |
| tentativas_falhas, bloqueado_ate | — | Iguais a hoje, agora por usuário |
| criado_em, atualizado_em | TIMESTAMPTZ | Preenchidos pelo sistema |

### 5.3 Migration `20261027120000_usuarios`

Ela é gerada com `prisma migrate dev --create-only` e ajustada à mão para não perder dados:

```sql
CREATE TYPE "Papel" AS ENUM ('ADMIN', 'VENDEDOR');

ALTER TABLE usuario
  ADD COLUMN login TEXT,
  ADD COLUMN papel "Papel" NOT NULL DEFAULT 'VENDEDOR',
  ADD COLUMN ativo BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN deve_trocar_senha BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN atualizado_em TIMESTAMPTZ(3) NOT NULL DEFAULT now();

-- O usuário que já existe vira administrador, com login "admin".
UPDATE usuario SET login = 'admin', papel = 'ADMIN'
 WHERE id = (SELECT min(id) FROM usuario);
UPDATE usuario SET login = 'usuario' || id WHERE login IS NULL;
ALTER TABLE usuario ALTER COLUMN login SET NOT NULL;
CREATE UNIQUE INDEX usuario_login_key ON usuario(login);

-- Produtos e vendas atuais passam a pertencer a esse administrador.
ALTER TABLE produto ADD COLUMN usuario_id INTEGER;
ALTER TABLE venda   ADD COLUMN usuario_id INTEGER;
UPDATE produto SET usuario_id = (SELECT min(id) FROM usuario);
UPDATE venda   SET usuario_id = (SELECT min(id) FROM usuario);
ALTER TABLE produto ALTER COLUMN usuario_id SET NOT NULL;
ALTER TABLE venda   ALTER COLUMN usuario_id SET NOT NULL;
ALTER TABLE produto ADD CONSTRAINT produto_usuario_id_fkey
  FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE venda ADD CONSTRAINT venda_usuario_id_fkey
  FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX produto_usuario_id_ativo_idx ON produto(usuario_id, ativo);
CREATE INDEX venda_usuario_id_data_venda_idx ON venda(usuario_id, data_venda);
```

> O login `admin` do usuário que já existe precisa ser comunicado ao cliente no deploy. A senha não muda.

### 5.4 Seeds

- `prisma/seed.ts`: se não existir **nenhum** usuário, cria o primeiro como `ADMIN` com `LOGIN_INICIAL` (padrão `admin`), `SENHA_INICIAL` e `NOME_INICIAL`. Se já existir algum, não faz nada (como hoje).
- `prisma/seed-demo.ts`: cria um admin e dois vendedores de exemplo, cada um com os próprios produtos e vendas, para testar o isolamento à mão.
- `.env.example`: acrescentar `LOGIN_INICIAL=admin`.

## 6. Design detalhado

### 6.1 Estrutura de pastas (novidades em **negrito**)

```
backend/src/
  common/
    decorators/
      usuario-atual.decorator.ts   SessaoAtual ganha papel
      **acesso.decorator.ts**   @SomenteAdmin(), @PermitidoSemTrocarSenha()
    **escopo/**
      **escopo-dados.ts**           filtroDoDono(), garantirDono()
      **escopo-dados.spec.ts**
  modules/
    auth/                          login com { login, senha }; GET /usuario
    **usuarios/**
      **usuarios.module.ts**
      **usuarios.controller.ts**    /api/usuarios (só ADMIN)
      **usuarios.service.ts**
      **usuarios.service.spec.ts**
      **domain/regras-usuarios.ts**     normalizarLogin, último admin
      **domain/regras-usuarios.spec.ts**
      **dto/** criar-usuario, atualizar-usuario, redefinir-senha, filtro-usuarios
    produtos/  vendas/  comissoes/  relatorios/   recebem a sessão e aplicam o escopo
```

`UsuarioRespostaDto` sai de `auth/dto` e vai para `usuarios/dto`, porque os dois módulos a usam. `UsuariosModule` exporta `UsuariosService` e importa `SessoesService` do `AuthModule`, para encerrar as sessões ao desativar um usuário ou redefinir a senha dele.

### 6.2 Sessão e guard

`SessaoAtual` passa a ser:

```ts
export interface SessaoAtual {
  sessaoId: number;
  usuarioId: number;
  papel: Papel;
  deveTrocarSenha: boolean;
}
```

`SessoesService.validar()` busca a sessão **com** o usuário (`include: { usuario: { select: { papel, ativo, deveTrocarSenha } } }`), na mesma consulta de hoje. Se `usuario.ativo === false`, a sessão é apagada e a resposta é `null` (401). Assim, mudar o papel ou desativar um usuário vale já na requisição seguinte, sem esperar o login.

O `SessaoGuard` (global) ganha duas verificações, nesta ordem, depois de validar a sessão:

1. **Troca de senha obrigatória:** com `deveTrocarSenha`, só passam `GET /usuario`, `PUT /usuario/senha` e `POST /logout`. O resto responde **403** `{ codigo: "TROCA_DE_SENHA_OBRIGATORIA", mensagem: "Troque sua senha para continuar." }`, e o front redireciona para a troca. As rotas liberadas são marcadas com `@PermitidoSemTrocarSenha()`.
2. **Papel:** rotas ou controllers com `@SomenteAdmin()` exigem `papel === 'ADMIN'`; senão respondem **403** `"Acesso restrito ao administrador."`.

Fazer tudo num guard só evita depender da ordem de registro de vários `APP_GUARD`.

### 6.3 Escopo de dados (`common/escopo/escopo-dados.ts`)

Todas as regras de "quem vê o quê" ficam em funções puras, testadas sozinhas, para os services não repetirem `if (papel === ...)`:

```ts
/** Filtro de dono para where do Prisma. */
export function filtroDoDono(sessao: SessaoAtual, usuarioFiltro?: number): { usuarioId?: number } {
  if (sessao.papel !== 'ADMIN') return { usuarioId: sessao.usuarioId }; // vendedor: sempre o próprio
  return usuarioFiltro !== undefined ? { usuarioId: usuarioFiltro } : {}; // admin: todos ou o filtrado
}

/** Lê o registro respeitando o escopo; 404 se o vendedor não for o dono. */
export function podeVer(sessao: SessaoAtual, donoId: number): boolean {
  return sessao.papel === 'ADMIN' || sessao.usuarioId === donoId;
}

/** Alterar exige ser o dono: 404 para vendedor, 403 para admin. */
export function garantirDono(sessao: SessaoAtual, donoId: number): void {
  if (sessao.usuarioId === donoId) return;
  if (sessao.papel === 'ADMIN')
    throw new ForbiddenException({ mensagem: 'Somente o dono pode alterar este registro.' });
  throw new NotFoundException({ mensagem: 'Registro não encontrado.' });
}
```

O parâmetro de consulta `usuario` (id) é aceito em `GET /produtos`, `GET /vendas` e `GET /resumo`. Para o vendedor ele é **ignorado**, e o escopo é sempre o dele.

### 6.4 Mudanças nos módulos existentes

Os controllers passam `@UsuarioAtual() sessao` para os services. Nenhum service confia em `usuarioId` vindo do corpo da requisição: o dono vem sempre da sessão.

| Módulo | Mudança |
|--------|---------|
| **Auth** | `login(login, senha)`: busca por `login` normalizado. Login inexistente ou usuário inativo → mesmo 401 `"Login ou senha incorretos."`, e mesmo assim roda um `conferirSenha` contra um hash fixo, para o tempo de resposta não denunciar o login. O bloqueio (5 erros → 5 min) passa a valer por usuário. Novo `GET /usuario` devolve o perfil da sessão. `alterarSenha` desliga `deveTrocarSenha`. |
| **Produtos** | `listar(sessao, filtro)` usa `where: { ...filtroDoDono(sessao, filtro.usuario) }`. `criar` grava `usuarioId: sessao.usuarioId`. `atualizar`/`desativar` chamam `garantirDono`. O nome deve ser único **por usuário** (`validarNomeUnico` filtra por `usuarioId`). `fornecedoresIguaisA` recebe o escopo. |
| **Vendas** | `listar` aplica `filtroDoDono`. `registrar`: o produto precisa ser ativo **e do próprio usuário**; senão 400 em `produtoId` (`"Escolha um produto ativo"`), sem revelar produtos de outros. Grava `usuarioId` igual ao do produto. `atualizar`/`excluir` chamam `garantirDono`. |
| **Comissões** | `alterarStatus` busca a comissão com `venda.usuarioId` e chama `garantirDono`. |
| **Relatórios** | `resumo(sessao, periodo)` soma `where: { ...filtroDoDono(sessao, periodo.usuario), dataVenda }`. Sem filtro, o admin vê o total de todos. |

**Respostas.** `ProdutoRespostaDto` e `VendaRespostaDto` ganham `dono: { id, nome }`, para a tela do admin mostrar de quem é cada registro. Para o vendedor, é sempre ele mesmo.

### 6.5 Regras de negócio dos usuários (`usuarios/domain/regras-usuarios.ts`)

1. **Login:** `trim` + minúsculas; regex `^[a-z0-9._-]{3,40}$`; único (400 em `login`: `"Este login já está em uso"`). A unicidade é garantida pelo índice `UNIQUE`; o erro `P2002` do Prisma é traduzido para esse 400.
2. **Senha:** de 6 a 72 caracteres (mesma regra do `AlterarSenhaDto`). Na criação e na redefinição pelo admin, o usuário fica com `deveTrocarSenha = true`.
3. **Último administrador:** não é possível desativar nem rebaixar a `VENDEDOR` o último `ADMIN` ativo (400 em `papel`/`ativo`: `"É preciso manter pelo menos um administrador ativo"`). A verificação e a escrita correm numa `$transaction` com contagem dos admins ativos.
4. **Autoproteção:** o admin não desativa nem rebaixa a si mesmo pela rota de admin (400). Isso impede que ele perca o acesso por engano.
5. **Desativar:** `ativo = false` e `sessoes.deleteMany({ usuarioId })`. Produtos, vendas e comissões ficam intactos e continuam visíveis ao admin. Usuário nunca é apagado (`onDelete: Restrict`).
6. **Reativar:** `ativo = true`. Zera o bloqueio de login (`tentativasFalhas = 0`, `bloqueadoAte = null`).
7. **Redefinir senha:** grava o novo hash, liga `deveTrocarSenha`, zera o bloqueio e encerra **todas** as sessões do usuário.

### 6.6 Casos de uso

1. O admin cria o vendedor "Ana" (login `ana`, senha provisória) e passa os dados para ela.
2. Ana entra, é obrigada a trocar a senha e só então chega ao painel, que está vazio porque ela ainda não tem dados.
3. Ana cadastra produtos e registra vendas. Ela vê só os próprios registros.
4. O admin abre o Histórico e vê as vendas de todos, com a coluna "Vendedor"; ele filtra por Ana.
5. O admin desativa Ana, que perde o acesso na hora. As vendas dela continuam nos relatórios do admin.
6. Ana esquece a senha; o admin a redefine, e Ana troca a senha no próximo acesso.

## 7. Interfaces (API)

Todas as rotas ficam sob `/api` e exigem sessão, menos o login. Os erros seguem o formato atual: 400 com erros por campo, 401 sem sessão, 403 sem permissão, 404 quando o registro não existe ou está fora do escopo.

### 7.1 Autenticação e perfil (alteradas)

| Método | Rota | Função |
|--------|------|--------|
| POST | `/api/login` | `{ login, senha }` → `UsuarioRespostaDto` + cookie. 401 = `"Login ou senha incorretos."`; 429 = bloqueado |
| POST | `/api/logout` | Igual a hoje |
| GET | `/api/usuario` | **Nova.** Perfil da sessão (o front usa para restaurar o estado ao recarregar) |
| PUT | `/api/usuario` | `{ nome }`: igual a hoje |
| PUT | `/api/usuario/senha` | `{ senhaAtual, novaSenha }`: igual a hoje; também desliga `deveTrocarSenha` |

`UsuarioRespostaDto`:

```json
{ "id": 2, "nome": "Ana Souza", "login": "ana", "papel": "VENDEDOR", "ativo": true,
  "deveTrocarSenha": false, "criadoEm": "2026-10-27T12:00:00.000Z" }
```

O hash da senha e os campos de bloqueio nunca saem na resposta.

### 7.2 Gestão de usuários (novas, `@SomenteAdmin()`)

| Método | Rota | Função |
|--------|------|--------|
| GET | `/api/usuarios` | Lista; filtros `busca` (nome ou login), `papel`, `ativo`; ordenada por nome |
| GET | `/api/usuarios/{id}` | Detalhe; 404 se não existir |
| POST | `/api/usuarios` | `{ nome, login, papel, senha }` → 201; usuário criado com `deveTrocarSenha = true` |
| PUT | `/api/usuarios/{id}` | `{ nome, login, papel, ativo }`: aplica as regras 1, 3, 4, 5 e 6 |
| DELETE | `/api/usuarios/{id}` | Desativa (204), igual a `DELETE /produtos/{id}` |
| PUT | `/api/usuarios/{id}/senha` | `{ novaSenha }` → 204; redefinição pelo admin (regra 7) |

### 7.3 Rotas de dados (alteradas)

| Rota | Mudança |
|------|---------|
| `GET /api/produtos`, `GET /api/vendas`, `GET /api/resumo` | Escopo pela sessão; novo filtro opcional `usuario` (só admin) |
| `POST /api/produtos`, `POST /api/vendas` | O dono é sempre quem está logado |
| `PUT`/`DELETE` em produtos e vendas, `PATCH /api/comissoes/{id}` | Só o dono altera: 404 para vendedor de fora, 403 para admin |

Todos os DTOs novos usam `class-validator` com mensagens em português, `@Aparar()` nos textos e `@ApiProperty` para o Swagger, como os DTOs atuais.

## 8. Segurança e testes

### Segurança
- Mensagem de login única para login inexistente, usuário inativo e senha errada, com tempo de resposta equalizado (comparação contra um hash fixo).
- O bloqueio por tentativas vale por usuário. Um login inexistente nunca bloqueia nada, para que um atacante não consiga bloquear contas reais testando logins aleatórios em massa.
- O escopo é aplicado no **service**, a partir da sessão, nunca de um campo do corpo. Ids de outros usuários respondem 404 ao vendedor.
- Desativar, mudar o papel ou redefinir a senha vale na requisição seguinte (o guard relê o usuário a cada chamada).
- Uma senha provisória obriga a troca antes de qualquer outra ação.

### Testes

| Tipo | O que cobre |
|------|-------------|
| Unitário | `regras-usuarios` (normalização e regex do login, último admin, autoproteção); `escopo-dados` (vendedor sempre o próprio, admin todos ou filtrado, 403 × 404); bloqueio por usuário |
| Service (Jest + Prisma simulado) | `UsuariosService` (criar, login duplicado → 400, desativar encerra sessões, redefinir senha); `AuthService` com login inexistente e usuário inativo |
| e2e (Supertest + branch Neon) | Vendedor A não vê nem altera dados de B (listas vazias, 404); admin lista tudo e filtra por `usuario`; admin recebe 403 ao alterar a venda de outro; vendedor recebe 403 em `/usuarios`; usuário desativado → 401 na hora; senha provisória → 403 `TROCA_DE_SENHA_OBRIGATORIA` até trocar; último admin não pode ser desativado; o resumo do vendedor soma só as próprias vendas |
| Migração | Rodar a migration num branch do Neon com dados reais: os produtos e as vendas atuais ficam com o admin, e o login `admin` entra com a senha de sempre |

Os testes e2e atuais (`test/app.e2e-spec.ts`) passam a fazer login com `{ login, senha }`. `test/fixtures.ts` ganha ajudantes para criar um usuário e entrar como ele.

## 9. Impacto no front-end (resumo)

- **Login:** novo campo Login. A entidade `Usuario` em `domain/entities/usuario.ts` já tem `login?`, que passa a ser obrigatório e ganha `papel`, `ativo` e `deveTrocarSenha`.
- **Sessão:** ao abrir o app, chamar `GET /api/usuario`; tratar o 403 `TROCA_DE_SENHA_OBRIGATORIA` levando à tela de troca de senha.
- **Admin:** nova tela "Usuários" em Configurações (lista, criar, editar, desativar, redefinir senha); filtro "Vendedor" e coluna "Vendedor" no Histórico, nas Comissões, nos Relatórios e no Início; botões de editar e excluir escondidos nos registros de outros usuários.
- **Backup (RF12):** para o admin, o JSON passa a incluir os dados de todos.

## 10. Ordem de implementação

1. Schema Prisma, migration ajustada à mão e seeds; rodar num branch do Neon.
2. `SessaoAtual` com papel, `SessoesService.validar` com o usuário, `SessaoGuard` com `@SomenteAdmin()` e a troca obrigatória.
3. `common/escopo` com testes unitários.
4. Auth: login por `login`, `GET /usuario`, troca de senha que desliga a flag.
5. Módulo `usuarios` (domain, DTOs, service, controller) com testes.
6. Escopo em Produtos, Vendas, Comissões e Relatórios, com `dono` nas respostas.
7. Atualizar o e2e e criar os novos cenários de isolamento.
8. Atualizar o README do back-end (variável `LOGIN_INICIAL`, login `admin` após a migração) e o SDD principal (RF01, modelo de dados, premissa "um único usuário").

Os passos 1 a 4 são bloqueantes. O 5 e o 6 podem andar em paralelo depois do 3.

## 11. Decisões e perguntas em aberto

**Decisões tomadas neste SDD**
- Dados separados por vendedor; o admin visualiza tudo (definido com a equipe em 27/10/2026).
- O admin **só visualiza** os dados dos outros e não os altera (403). Isso preserva a autoria dos registros e é fácil de liberar depois: basta trocar `garantirDono` por `podeVer` nas escritas.
- O login é um nome de usuário, não um e-mail, porque não há envio de e-mails no sistema.
- Não há auto-cadastro: só o admin cria contas.

**Perguntas para o cliente**
- [ ] O admin deve poder **editar** vendas e marcar comissões de outros vendedores, ou só ver?
- [ ] Os produtos devem continuar sendo de cada vendedor, ou haverá um catálogo comum cadastrado pelo admin?
- [ ] Qual login o cliente quer usar no lugar do `admin` gerado pela migração?
- [ ] É preciso registrar quem alterou cada registro (auditoria) além do dono?
