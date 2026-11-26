-- Cria um usuário direto no banco (PostgreSQL), sem passar pela API.
-- Alternativa ao npm run usuario:criar para quando só se tem acesso ao console SQL
-- (ex.: SQL Editor do Neon). No dia a dia, use a tela Configurações > Usuários.
--
-- Troque os valores em "dados" e rode o arquivo inteiro. A senha vira hash bcrypt
-- (custo 12, o mesmo de src/modules/auth/domain/senha.ts) pela extensão pgcrypto;
-- o bcrypt do Node confere hashes "$2a$" normalmente.
-- Regras (as mesmas de regras-usuarios.ts): nome de 2 a 80 caracteres, login de 3 a 40
-- com letras minúsculas sem acento, números, ponto, hífen ou sublinhado, senha de 6 a 72.
-- Não deixe este arquivo salvo com uma senha real.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

WITH dados AS (
  SELECT
    trim('Nome do Usuário')        AS nome,
    lower(trim('login.do.usuario')) AS login,
    'senha-provisoria'             AS senha,
    'VENDEDOR'::"Papel"            AS papel,             -- ADMIN ou VENDEDOR
    true                           AS deve_trocar_senha  -- exige trocar a senha no 1º acesso
)
INSERT INTO "usuario" ("nome", "login", "senha_hash", "papel", "deve_trocar_senha", "atualizado_em")
SELECT nome, login, crypt(senha, gen_salt('bf', 12)), papel, deve_trocar_senha, CURRENT_TIMESTAMP
  FROM dados
 WHERE char_length(nome) BETWEEN 2 AND 80
   AND login ~ '^[a-z0-9._-]{3,40}$'
   AND char_length(senha) BETWEEN 6 AND 72
RETURNING "id", "nome", "login", "papel", "deve_trocar_senha";

-- Nenhuma linha devolvida = algum valor fora das regras acima (nada foi gravado).
-- Login repetido falha com erro na restrição "usuario_login_key".
