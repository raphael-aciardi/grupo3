-- Vários usuários (SDD-Usuarios, seção 5.3). Ajustada à mão para não perder dados:
-- o usuário que já existe vira ADMIN com login "admin" (a senha não muda) e fica
-- dono de todos os produtos e vendas cadastrados até aqui.

-- CreateEnum
CREATE TYPE "Papel" AS ENUM ('ADMIN', 'VENDEDOR');

-- AlterTable
ALTER TABLE "usuario" ADD COLUMN     "ativo" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "deve_trocar_senha" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "login" TEXT,
ADD COLUMN     "papel" "Papel" NOT NULL DEFAULT 'VENDEDOR';

-- O Prisma preenche atualizado_em (@updatedAt); o default só servia às linhas existentes.
ALTER TABLE "usuario" ALTER COLUMN "atualizado_em" DROP DEFAULT;

UPDATE "usuario" SET "login" = 'admin', "papel" = 'ADMIN'
 WHERE "id" = (SELECT min("id") FROM "usuario");
UPDATE "usuario" SET "login" = 'usuario' || "id" WHERE "login" IS NULL;
ALTER TABLE "usuario" ALTER COLUMN "login" SET NOT NULL;

-- AlterTable
ALTER TABLE "produto" ADD COLUMN     "usuario_id" INTEGER;
ALTER TABLE "venda" ADD COLUMN     "usuario_id" INTEGER;

UPDATE "produto" SET "usuario_id" = (SELECT min("id") FROM "usuario");
UPDATE "venda" SET "usuario_id" = (SELECT min("id") FROM "usuario");

ALTER TABLE "produto" ALTER COLUMN "usuario_id" SET NOT NULL;
ALTER TABLE "venda" ALTER COLUMN "usuario_id" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "usuario_login_key" ON "usuario"("login");

-- CreateIndex
CREATE INDEX "produto_usuario_id_ativo_idx" ON "produto"("usuario_id", "ativo");

-- CreateIndex
CREATE INDEX "venda_usuario_id_data_venda_idx" ON "venda"("usuario_id", "data_venda");

-- AddForeignKey
ALTER TABLE "produto" ADD CONSTRAINT "produto_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venda" ADD CONSTRAINT "venda_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
