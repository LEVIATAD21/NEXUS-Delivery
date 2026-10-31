-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RestaurantStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'MANAGER', 'STAFF');

-- CreateEnum
CREATE TYPE "CourierStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "DeliveryPayer" AS ENUM ('CUSTOMER', 'RESTAURANT');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDENTE', 'ACEITO', 'PREPARANDO', 'PRONTO', 'ENTREGUE', 'CONCLUIDO', 'CANCELADO_PELO_RESTAURANTE', 'CANCELADO_PELO_CLIENTE', 'NAO_ACEITO');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('SOLICITADA', 'OFERECIDA', 'ACEITA', 'COLETADA', 'EM_TRANSITO', 'ENTREGUE', 'FINALIZADO', 'RECUSADA', 'CANCELADA', 'FALHA');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'PENDING', 'PAID', 'SETTLED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED', 'CHARGEBACK');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('PIX', 'CARTAO_CREDITO', 'CARTAO_DEBITO', 'BOLETO');

-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('MOCK', 'ASAAS', 'PAGARME', 'MERCADO_PAGO');

-- CreateEnum
CREATE TYPE "ProviderAccountType" AS ENUM ('MASTER', 'SUBACCOUNT', 'EXTERNAL');

-- CreateEnum
CREATE TYPE "ProviderAccountStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "FinancialTransactionType" AS ENUM ('COBRANCA_ALIMENTO', 'COBRANCA_ENTREGA', 'SPLIT', 'REPASSE', 'ESTORNO', 'CHARGEBACK', 'AJUSTE', 'MENSALIDADE');

-- CreateEnum
CREATE TYPE "FinancialTransactionStatus" AS ENUM ('PENDENTE', 'CONCLUIDO', 'FALHOU', 'ESTORNADO');

-- CreateEnum
CREATE TYPE "LedgerAccount" AS ENUM ('CASH_NEXUS', 'CASH_RESTAURANT', 'CASH_COURIER', 'CASH_GATEWAY', 'RECEIVABLE_CUSTOMER', 'OBLIGATION_COURIER', 'OBLIGATION_RESTAURANT', 'REVENUE_NEXUS', 'REVENUE_RESTAURANT', 'REVENUE_COURIER', 'GATEWAY_FEES');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('PROCESSING', 'PAID', 'FAILED');

-- CreateEnum
CREATE TYPE "WebhookStatus" AS ENUM ('RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED');

-- CreateEnum
CREATE TYPE "SubjectType" AS ENUM ('CUSTOMER', 'RESTAURANT', 'COURIER', 'ADMIN');

-- CreateTable
CREATE TABLE "plano" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "precoCents" INTEGER NOT NULL,
    "maxProdutos" INTEGER NOT NULL DEFAULT 100,
    "funcionalidades" JSONB NOT NULL DEFAULT '[]',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plano_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assinatura" (
    "id" UUID NOT NULL,
    "restauranteId" UUID NOT NULL,
    "planoId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "inicioEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fimEm" TIMESTAMP(3),
    "providerSubscriptionId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assinatura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurante" (
    "id" UUID NOT NULL,
    "razaoSocial" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "nomeFantasia" TEXT NOT NULL,
    "endereco" TEXT NOT NULL,
    "numero" TEXT,
    "bairro" TEXT,
    "cidade" TEXT NOT NULL,
    "uf" CHAR(2) NOT NULL,
    "cep" CHAR(8) NOT NULL,
    "telefone" TEXT NOT NULL,
    "emailFinanceiro" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "lat" DECIMAL(10,7),
    "lon" DECIMAL(10,7),
    "statusConta" "RestaurantStatus" NOT NULL DEFAULT 'PENDING',
    "planoId" UUID,
    "rateioEntrega" "DeliveryPayer" NOT NULL DEFAULT 'CUSTOMER',
    "taxaPlataformaCents" INTEGER NOT NULL DEFAULT 0,
    "taxaBaseCents" INTEGER NOT NULL DEFAULT 300,
    "taxaPorKmCents" INTEGER NOT NULL DEFAULT 200,
    "taxaMinimaCents" INTEGER NOT NULL DEFAULT 800,
    "remuneracaoBaseCents" INTEGER NOT NULL DEFAULT 300,
    "remuneracaoPorKmCents" INTEGER NOT NULL DEFAULT 150,
    "remuneracaoMinimaCents" INTEGER NOT NULL DEFAULT 500,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "restaurante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurante_membro" (
    "id" UUID NOT NULL,
    "restauranteId" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" "MemberRole" NOT NULL DEFAULT 'STAFF',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurante_membro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cliente" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "telefone" TEXT,
    "cpf" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "endereco" (
    "id" UUID NOT NULL,
    "clienteId" UUID NOT NULL,
    "apelido" TEXT,
    "rua" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "complemento" TEXT,
    "bairro" TEXT NOT NULL,
    "cidade" TEXT NOT NULL,
    "uf" CHAR(2) NOT NULL,
    "cep" CHAR(8) NOT NULL,
    "lat" DECIMAL(10,7),
    "lon" DECIMAL(10,7),
    "principal" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "endereco_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produto" (
    "id" UUID NOT NULL,
    "restauranteId" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "categoria" TEXT NOT NULL DEFAULT 'Geral',
    "descricao" TEXT,
    "precoCents" INTEGER NOT NULL,
    "imagemUrl" TEXT,
    "estoque" INTEGER,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "produto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pedido" (
    "id" UUID NOT NULL,
    "restauranteId" UUID NOT NULL,
    "clienteId" UUID NOT NULL,
    "valorProdutosCents" INTEGER NOT NULL,
    "valorEntregaCents" INTEGER NOT NULL,
    "valorTotalCents" INTEGER NOT NULL,
    "valorRemuneracaoCents" INTEGER NOT NULL,
    "distanciaKm" DECIMAL(6,2) NOT NULL,
    "taxaPlataformaCents" INTEGER NOT NULL DEFAULT 0,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDENTE',
    "formaPagamento" "PaymentMethod" NOT NULL,
    "pagadorEntrega" "DeliveryPayer" NOT NULL,
    "observacao" TEXT,
    "enderecoSnapshot" JSONB NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "aceitoEm" TIMESTAMP(3),
    "prontoEm" TIMESTAMP(3),
    "entregueEm" TIMESTAMP(3),
    "canceladoEm" TIMESTAMP(3),
    "motivoCancelamento" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pedido_item" (
    "id" UUID NOT NULL,
    "pedidoId" UUID NOT NULL,
    "produtoId" UUID NOT NULL,
    "nomeSnapshot" TEXT NOT NULL,
    "precoUnitCents" INTEGER NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "observacao" TEXT,

    CONSTRAINT "pedido_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entrega" (
    "id" UUID NOT NULL,
    "pedidoId" UUID NOT NULL,
    "entregadorId" UUID,
    "restauranteId" UUID NOT NULL,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'SOLICITADA',
    "distanciaKm" DECIMAL(6,2) NOT NULL,
    "valorEntregaCents" INTEGER NOT NULL,
    "valorRemuneracaoCents" INTEGER NOT NULL,
    "taxaPlataformaCents" INTEGER NOT NULL,
    "localColeta" JSONB NOT NULL,
    "localEntrega" JSONB NOT NULL,
    "dataOferta" TIMESTAMP(3),
    "dataAceite" TIMESTAMP(3),
    "dataColeta" TIMESTAMP(3),
    "dataEntrega" TIMESTAMP(3),
    "motivoFalha" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "entrega_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entregador" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "cpfCnpj" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "statusCadastro" "CourierStatus" NOT NULL DEFAULT 'PENDING',
    "veiculo" TEXT,
    "habilitacao" TEXT,
    "enderecoResidencial" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "entregador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entregador_restaurante" (
    "entregadorId" UUID NOT NULL,
    "restauranteId" UUID NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entregador_restaurante_pkey" PRIMARY KEY ("entregadorId","restauranteId")
);

-- CreateTable
CREATE TABLE "subconta_provider" (
    "id" UUID NOT NULL,
    "ownerType" TEXT NOT NULL,
    "ownerId" UUID NOT NULL,
    "provider" "PaymentProvider" NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "walletId" TEXT,
    "accountMode" "ProviderAccountType" NOT NULL DEFAULT 'SUBACCOUNT',
    "status" "ProviderAccountStatus" NOT NULL DEFAULT 'PENDING',
    "canReceive" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subconta_provider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_intent" (
    "id" UUID NOT NULL,
    "pedidoId" UUID NOT NULL,
    "valorAlimentosCents" INTEGER NOT NULL,
    "valorEntregaCents" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "pagadorEntrega" "DeliveryPayer" NOT NULL,
    "formaPagamento" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "provider" "PaymentProvider" NOT NULL DEFAULT 'MOCK',
    "providerPaymentIdAlimentos" TEXT,
    "providerPaymentIdEntrega" TEXT,
    "metadata" JSONB,
    "dataPagamento" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_intent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_transaction" (
    "id" UUID NOT NULL,
    "paymentIntentId" UUID,
    "pedidoId" UUID,
    "restauranteId" UUID,
    "entregadorId" UUID,
    "tipo" "FinancialTransactionType" NOT NULL,
    "valorCents" INTEGER NOT NULL,
    "taxasCents" INTEGER NOT NULL DEFAULT 0,
    "valorLiquidoCents" INTEGER NOT NULL,
    "moeda" CHAR(3) NOT NULL DEFAULT 'BRL',
    "estado" "FinancialTransactionStatus" NOT NULL DEFAULT 'PENDENTE',
    "provider" "PaymentProvider",
    "providerTransactionId" TEXT,
    "descricao" TEXT,
    "dataLiquidacao" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entry" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "tipoLancamento" TEXT NOT NULL,
    "conta" "LedgerAccount" NOT NULL,
    "debitoCents" INTEGER NOT NULL DEFAULT 0,
    "creditoCents" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "data" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "estorno" (
    "id" UUID NOT NULL,
    "paymentIntentId" UUID NOT NULL,
    "valorCents" INTEGER NOT NULL,
    "escopo" TEXT NOT NULL DEFAULT 'TOTAL',
    "motivo" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "providerRefundId" TEXT,
    "solicitadoPor" "SubjectType" NOT NULL,
    "solicitadoPorId" UUID NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "estorno_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repasse" (
    "id" UUID NOT NULL,
    "entregadorId" UUID NOT NULL,
    "valorCents" INTEGER NOT NULL,
    "status" "PayoutStatus" NOT NULL DEFAULT 'PROCESSING',
    "providerTransferId" TEXT,
    "destinoId" TEXT,
    "erro" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "repasse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_event" (
    "id" UUID NOT NULL,
    "provider" "PaymentProvider" NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "assinatura" TEXT,
    "status" "WebhookStatus" NOT NULL DEFAULT 'RECEIVED',
    "erro" TEXT,
    "recebidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processadoEm" TIMESTAMP(3),

    CONSTRAINT "webhook_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_key" (
    "id" UUID NOT NULL,
    "escopo" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "hashRequisicao" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "respostaCode" INTEGER,
    "respostaBody" JSONB,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "idempotency_key_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_token" (
    "id" UUID NOT NULL,
    "subjectType" "SubjectType" NOT NULL,
    "subjectId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "revogadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "atorTipo" "SubjectType" NOT NULL,
    "atorId" UUID NOT NULL,
    "acao" TEXT NOT NULL,
    "entidade" TEXT NOT NULL,
    "entidadeId" TEXT,
    "metadata" JSONB,
    "ip" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "assinatura_restauranteId_key" ON "assinatura"("restauranteId");

-- CreateIndex
CREATE UNIQUE INDEX "assinatura_providerSubscriptionId_key" ON "assinatura"("providerSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "restaurante_cnpj_key" ON "restaurante"("cnpj");

-- CreateIndex
CREATE UNIQUE INDEX "restaurante_emailFinanceiro_key" ON "restaurante"("emailFinanceiro");

-- CreateIndex
CREATE INDEX "restaurante_statusConta_idx" ON "restaurante"("statusConta");

-- CreateIndex
CREATE UNIQUE INDEX "restaurante_membro_email_key" ON "restaurante_membro"("email");

-- CreateIndex
CREATE INDEX "restaurante_membro_restauranteId_idx" ON "restaurante_membro"("restauranteId");

-- CreateIndex
CREATE UNIQUE INDEX "cliente_email_key" ON "cliente"("email");

-- CreateIndex
CREATE UNIQUE INDEX "cliente_cpf_key" ON "cliente"("cpf");

-- CreateIndex
CREATE INDEX "endereco_clienteId_idx" ON "endereco"("clienteId");

-- CreateIndex
CREATE INDEX "produto_restauranteId_status_idx" ON "produto"("restauranteId", "status");

-- CreateIndex
CREATE INDEX "pedido_restauranteId_status_idx" ON "pedido"("restauranteId", "status");

-- CreateIndex
CREATE INDEX "pedido_clienteId_criadoEm_idx" ON "pedido"("clienteId", "criadoEm");

-- CreateIndex
CREATE INDEX "pedido_criadoEm_idx" ON "pedido"("criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "pedido_item_pedidoId_produtoId_key" ON "pedido_item"("pedidoId", "produtoId");

-- CreateIndex
CREATE UNIQUE INDEX "entrega_pedidoId_key" ON "entrega"("pedidoId");

-- CreateIndex
CREATE INDEX "entrega_entregadorId_status_idx" ON "entrega"("entregadorId", "status");

-- CreateIndex
CREATE INDEX "entrega_restauranteId_status_idx" ON "entrega"("restauranteId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "entregador_cpfCnpj_key" ON "entregador"("cpfCnpj");

-- CreateIndex
CREATE UNIQUE INDEX "entregador_email_key" ON "entregador"("email");

-- CreateIndex
CREATE INDEX "entregador_statusCadastro_idx" ON "entregador"("statusCadastro");

-- CreateIndex
CREATE UNIQUE INDEX "subconta_provider_providerAccountId_key" ON "subconta_provider"("providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "subconta_provider_walletId_key" ON "subconta_provider"("walletId");

-- CreateIndex
CREATE INDEX "subconta_provider_ownerType_ownerId_idx" ON "subconta_provider"("ownerType", "ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_intent_pedidoId_key" ON "payment_intent"("pedidoId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_intent_providerPaymentIdAlimentos_key" ON "payment_intent"("providerPaymentIdAlimentos");

-- CreateIndex
CREATE UNIQUE INDEX "payment_intent_providerPaymentIdEntrega_key" ON "payment_intent"("providerPaymentIdEntrega");

-- CreateIndex
CREATE INDEX "payment_intent_status_idx" ON "payment_intent"("status");

-- CreateIndex
CREATE UNIQUE INDEX "financial_transaction_providerTransactionId_key" ON "financial_transaction"("providerTransactionId");

-- CreateIndex
CREATE INDEX "financial_transaction_estado_criadoEm_idx" ON "financial_transaction"("estado", "criadoEm");

-- CreateIndex
CREATE INDEX "financial_transaction_restauranteId_criadoEm_idx" ON "financial_transaction"("restauranteId", "criadoEm");

-- CreateIndex
CREATE INDEX "financial_transaction_entregadorId_criadoEm_idx" ON "financial_transaction"("entregadorId", "criadoEm");

-- CreateIndex
CREATE INDEX "ledger_entry_conta_data_idx" ON "ledger_entry"("conta", "data");

-- CreateIndex
CREATE INDEX "ledger_entry_transactionId_idx" ON "ledger_entry"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "estorno_providerRefundId_key" ON "estorno"("providerRefundId");

-- CreateIndex
CREATE INDEX "estorno_paymentIntentId_idx" ON "estorno"("paymentIntentId");

-- CreateIndex
CREATE UNIQUE INDEX "repasse_providerTransferId_key" ON "repasse"("providerTransferId");

-- CreateIndex
CREATE INDEX "repasse_entregadorId_criadoEm_idx" ON "repasse"("entregadorId", "criadoEm");

-- CreateIndex
CREATE INDEX "webhook_event_status_recebidoEm_idx" ON "webhook_event"("status", "recebidoEm");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_event_provider_eventId_key" ON "webhook_event"("provider", "eventId");

-- CreateIndex
CREATE INDEX "idempotency_key_criadoEm_idx" ON "idempotency_key"("criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_key_escopo_chave_key" ON "idempotency_key"("escopo", "chave");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_token_tokenHash_key" ON "refresh_token"("tokenHash");

-- CreateIndex
CREATE INDEX "refresh_token_subjectType_subjectId_idx" ON "refresh_token"("subjectType", "subjectId");

-- CreateIndex
CREATE INDEX "audit_log_entidade_entidadeId_idx" ON "audit_log"("entidade", "entidadeId");

-- CreateIndex
CREATE INDEX "audit_log_atorId_criadoEm_idx" ON "audit_log"("atorId", "criadoEm");

-- AddForeignKey
ALTER TABLE "assinatura" ADD CONSTRAINT "assinatura_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "restaurante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assinatura" ADD CONSTRAINT "assinatura_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "plano"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurante" ADD CONSTRAINT "restaurante_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "plano"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurante_membro" ADD CONSTRAINT "restaurante_membro_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "restaurante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "endereco" ADD CONSTRAINT "endereco_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produto" ADD CONSTRAINT "produto_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "restaurante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "restaurante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedido_item" ADD CONSTRAINT "pedido_item_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedido_item" ADD CONSTRAINT "pedido_item_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "produto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entrega" ADD CONSTRAINT "entrega_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entrega" ADD CONSTRAINT "entrega_entregadorId_fkey" FOREIGN KEY ("entregadorId") REFERENCES "entregador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entrega" ADD CONSTRAINT "entrega_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "restaurante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregador_restaurante" ADD CONSTRAINT "entregador_restaurante_entregadorId_fkey" FOREIGN KEY ("entregadorId") REFERENCES "entregador"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregador_restaurante" ADD CONSTRAINT "entregador_restaurante_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "restaurante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_intent" ADD CONSTRAINT "payment_intent_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_transaction" ADD CONSTRAINT "financial_transaction_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "payment_intent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_transaction" ADD CONSTRAINT "financial_transaction_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_transaction" ADD CONSTRAINT "financial_transaction_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "restaurante"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_transaction" ADD CONSTRAINT "financial_transaction_entregadorId_fkey" FOREIGN KEY ("entregadorId") REFERENCES "entregador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "financial_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estorno" ADD CONSTRAINT "estorno_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "payment_intent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repasse" ADD CONSTRAINT "repasse_entregadorId_fkey" FOREIGN KEY ("entregadorId") REFERENCES "entregador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

