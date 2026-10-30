# Gestão de Vendas e Comissões (front-end)

React + Vite + TypeScript (strict), shadcn/ui + Tailwind, React Hook Form + Zod, Vitest + Testing Library.

## Como rodar

```bash
npm install
npm run dev        # http://localhost:5173
```

### Com mock (padrão em desenvolvimento)

`.env.development` traz `VITE_USE_MOCK=true`: os repositórios em memória
(`src/infrastructure/mock`) substituem a API. Os dados de exemplo voltam ao estado inicial
quando a página é recarregada (a sessão também: é preciso entrar de novo). O acesso é por login e
senha, com as mesmas regras da API (papéis ADMIN e VENDEDOR, senha provisória, dados isolados por
dono, bloqueio após 5 senhas erradas). Os usuários de exemplo, em
`src/infrastructure/mock/dadosExemplo.ts`, têm a senha `123456`:

| Login | Papel | Dados |
| --- | --- | --- |
| `admin` | Administrador | produtos e vendas do protótipo; gerencia usuários e vê os dados de todos |
| `ana` | Vendedora | 2 produtos e 3 vendas só dela |

Sem a variável `VITE_USE_MOCK` (ex.: `.env` ausente), o mock é usado em desenvolvimento e a API em produção.

### Com o back-end NestJS

Crie `.env.development.local` com:

```
VITE_USE_MOCK=false
VITE_API_BASE_URL=/api
```

Em `npm run dev`, o Vite repassa `/api` para `http://localhost:3000` (troque com a variável de
ambiente `VITE_API_PROXY_TARGET`). Front e API ficam na mesma origem, então o cookie de sessão
funciona sem configurar CORS. O build de produção (`.env.production`) usa a API HTTP.

### Scripts

| Comando | O que faz |
| --- | --- |
| `npm run build` | checagem de tipos + build de produção em `dist/` |
| `npm run typecheck` | `tsc --noEmit` do app e do `vite.config.ts` |
| `npm run lint` | ESLint, incluindo as regras de dependência entre camadas |
| `npm test` | Vitest (uma execução) |

## Arquitetura em camadas

```
src/
  domain/          entidades, esquemas Zod, regras puras, portas (interfaces dos repositórios), erros
  application/     casos de uso, hooks (useProdutos, useRegistrarVenda...), AuthContext, injeção das portas
  infrastructure/  cliente HTTP, repositórios HTTP, repositórios mock em memória (com a sessão)
  presentation/    páginas, layout, formulários, componentes (shadcn em components/ui), rotas
  app/             composição: escolhe HTTP ou mock, providers, roteador
```

### Regra de dependência

```
presentation ──► application ──► domain ◄── infrastructure
                         ▲                         ▲
                         └──────── app ────────────┘   (só app liga infrastructure às portas)
```

- **domain** não importa nada das outras camadas nem React; não usa `fetch` nem `localStorage`.
- **application** depende só do domain (tipos, regras, portas). Nunca chama `fetch`: recebe as
  implementações por contexto (`RepositoriosProvider`).
- **infrastructure** implementa as portas do domain e traduz HTTP para erros do domínio
  (401 → `NaoAutenticadoError`, 400 → `ValidacaoError` com erros por campo). Não conhece React.
- **presentation** usa os hooks da application e, para tipos, esquemas e o cálculo da comissão em
  tempo real, o domain. Nunca importa infrastructure nem app.
- **app** é o único lugar que conhece todas as camadas.

Essas regras são verificadas por `no-restricted-imports` e `no-restricted-globals` em
`eslint.config.js`; `npm run lint` falha se alguém atravessar uma camada.

### Contrato assumido com a API (confirmar com o back-end)

Referência: `SDD-Usuarios.md` (seções 4, 7 e 9) e `backend/test/contrato-http.spec.ts`.

- `POST /login` com `{ login, senha }` devolve o `Usuario`
  (`{ id, nome, login, papel, ativo, deveTrocarSenha, criadoEm }`); 401 é "Login ou senha incorretos."
  e 429 é o bloqueio por tentativas.
- A sessão é só o cookie HttpOnly: nada fica no `localStorage`. Ao abrir o app, `GET /usuario`
  restaura o usuário (401 = ainda não entrou) e qualquer 401 depois disso leva ao login.
- `PUT /usuario` com `{ nome }` atualiza o perfil; `PUT /usuario/senha` troca a senha e também
  libera a senha provisória.
- Senha provisória (`deveTrocarSenha`): a API responde 403 `{ codigo: "TROCA_DE_SENHA_OBRIGATORIA" }` em
  tudo, menos em `GET /usuario` e na troca de senha. O front leva à tela `/trocar-senha`, que tem
  "Sair da conta", e só libera o resto do app depois da troca.
- Só ADMIN (vendedor recebe 403): `/usuarios` (listar com `busca`, `papel` e `ativo`, criar, editar,
  `DELETE` que desativa) e `PUT /usuarios/{id}/senha`. A tela fica em Configurações > Usuários,
  que só existe para o administrador.
- `GET /produtos`, `/vendas` e `/resumo` aceitam `?usuario=<id>` (só vale para o administrador, que sem
  o filtro vê os dados de todos). Produtos e vendas trazem `dono: { id, nome }`; as telas do admin
  ganham a coluna e o filtro "Vendedor", e editar/excluir somem nos registros de outro dono
  (a API responde 403 ao admin e 404 ao vendedor).
- `POST /produtos` e `PUT /produtos/{id}` são multipart com as partes `produto` (JSON) e `foto`
  (arquivo, opcional no PUT).
- `Produto` tem `categoria` e `fornecedor` (texto, obrigatórios) no JSON e na parte `produto` do multipart.
- `GET /vendas` aceita também `fornecedor` e devolve cada venda com `produtoNome`, `produtoCategoria`,
  `produtoFornecedor`, `fotoUrl` (opcional) e a `comissao` embutida.
- `POST /vendas` aceita `statusComissao` (`PENDENTE` ou `RECEBIDA`); com `RECEBIDA`, a comissão nasce
  recebida na data da venda. Se a API devolver `PENDENTE`, o front faz `PATCH /comissoes/{id}` em seguida.
- `POST /vendas` e `PUT /vendas/{id}` com foto vão em multipart (partes `venda` em JSON e `foto`);
  sem foto, continuam em JSON.
- Erros 400: aceita `{ erros | errors | fieldErrors | campos }` como mapa `campo → mensagem` ou
  lista `[{ campo | field, mensagem | message | defaultMessage }]`.
- Se o back-end usar CSRF com cookie `XSRF-TOKEN`, o cliente reenvia o token em `X-XSRF-TOKEN`.
