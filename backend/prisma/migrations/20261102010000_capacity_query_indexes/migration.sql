-- Cover hot list and expiry queries used by the API.
-- Replace narrower prefix indexes where the composite index provides the
-- same leading columns and adds the ordering/filter columns used by queries.

DROP INDEX IF EXISTS "endereco_clienteId_idx";
CREATE INDEX "endereco_clienteId_principal_criadoEm_idx"
  ON "endereco" ("clienteId", "principal", "criadoEm");

DROP INDEX IF EXISTS "entrega_entregadorId_status_idx";
CREATE INDEX "entrega_entregadorId_status_dataOferta_idx"
  ON "entrega" ("entregadorId", "status", "dataOferta");

CREATE INDEX "entrega_entregadorId_criadoEm_idx"
  ON "entrega" ("entregadorId", "criadoEm");

CREATE INDEX "pedido_restauranteId_criadoEm_idx"
  ON "pedido" ("restauranteId", "criadoEm");

CREATE INDEX "pedido_status_expiraEm_idx"
  ON "pedido" ("status", "expiraEm");
