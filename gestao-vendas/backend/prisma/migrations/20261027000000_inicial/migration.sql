-- CreateEnum
CREATE TYPE "StatusComissao" AS ENUM ('PENDENTE', 'RECEBIDA');

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "tentativas_falhas" INTEGER NOT NULL DEFAULT 0,
    "bloqueado_ate" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessao" (
    "id" SERIAL NOT NULL,
    "token_hash" TEXT NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "expira_em" TIMESTAMPTZ(3) NOT NULL,
    "criada_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produto" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "fornecedor" TEXT NOT NULL,
    "descricao" TEXT,
    "preco" DECIMAL(12,2) NOT NULL,
    "percentual_comissao" DECIMAL(5,2) NOT NULL,
    "foto_url" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "produto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venda" (
    "id" SERIAL NOT NULL,
    "produto_id" INTEGER NOT NULL,
    "data_venda" DATE NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "valor_unitario" DECIMAL(12,2) NOT NULL,
    "valor_total" DECIMAL(12,2) NOT NULL,
    "foto_url" TEXT,
    "observacao" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "venda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comissao" (
    "id" SERIAL NOT NULL,
    "venda_id" INTEGER NOT NULL,
    "percentual" DECIMAL(5,2) NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "status" "StatusComissao" NOT NULL DEFAULT 'PENDENTE',
    "data_recebimento" DATE,

    CONSTRAINT "comissao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sessao_token_hash_key" ON "sessao"("token_hash");

-- CreateIndex
CREATE INDEX "sessao_expira_em_idx" ON "sessao"("expira_em");

-- CreateIndex
CREATE INDEX "produto_ativo_idx" ON "produto"("ativo");

-- CreateIndex
CREATE INDEX "venda_data_venda_idx" ON "venda"("data_venda");

-- CreateIndex
CREATE INDEX "venda_produto_id_idx" ON "venda"("produto_id");

-- CreateIndex
CREATE UNIQUE INDEX "comissao_venda_id_key" ON "comissao"("venda_id");

-- CreateIndex
CREATE INDEX "comissao_status_idx" ON "comissao"("status");

-- AddForeignKey
ALTER TABLE "sessao" ADD CONSTRAINT "sessao_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venda" ADD CONSTRAINT "venda_produto_id_fkey" FOREIGN KEY ("produto_id") REFERENCES "produto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comissao" ADD CONSTRAINT "comissao_venda_id_fkey" FOREIGN KEY ("venda_id") REFERENCES "venda"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Regras do SDD (seção 5) garantidas também no banco. O Prisma não representa
-- CHECK no schema.prisma, então elas ficam só aqui (o Migrate não as remove).
ALTER TABLE "produto" ADD CONSTRAINT "produto_preco_positivo" CHECK ("preco" > 0);
ALTER TABLE "produto" ADD CONSTRAINT "produto_percentual_0_a_100" CHECK ("percentual_comissao" BETWEEN 0 AND 100);
ALTER TABLE "venda" ADD CONSTRAINT "venda_quantidade_positiva" CHECK ("quantidade" > 0);
ALTER TABLE "venda" ADD CONSTRAINT "venda_valor_unitario_positivo" CHECK ("valor_unitario" > 0);
ALTER TABLE "comissao" ADD CONSTRAINT "comissao_percentual_0_a_100" CHECK ("percentual" BETWEEN 0 AND 100);
-- RECEBIDA tem data de recebimento; PENDENTE não tem.
ALTER TABLE "comissao" ADD CONSTRAINT "comissao_data_conforme_status" CHECK (("status" = 'RECEBIDA') = ("data_recebimento" IS NOT NULL));
