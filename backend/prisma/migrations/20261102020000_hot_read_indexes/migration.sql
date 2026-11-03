-- Indexes for read paths exercised by the customer/catalog workload.
-- Each index follows the exact equality filters and ordering used by Prisma.

DROP INDEX IF EXISTS "restaurante_statusConta_idx";
CREATE INDEX "restaurante_statusConta_nomeFantasia_idx"
  ON "restaurante" ("statusConta", "nomeFantasia");

DROP INDEX IF EXISTS "endereco_clienteId_principal_criadoEm_idx";
CREATE INDEX "endereco_clienteId_principal_criadoEm_mixed_order_idx"
  ON "endereco" ("clienteId", "principal" DESC, "criadoEm" ASC);

DROP INDEX IF EXISTS "produto_restauranteId_status_idx";
CREATE INDEX "produto_restauranteId_status_categoria_nome_idx"
  ON "produto" ("restauranteId", "status", "categoria", "nome");
