# NEXUS Delivery — Backend

Implementação do backend descrito em `Especificação Técnica – Backend do NEXUS Delivery.pdf`.
Stack: **NestJS 11 + Prisma 6 + PostgreSQL 16 + TypeScript**, swagger em `/api/docs`.

O objetivo é um núcleo de produção possível: multi-tenant por `restauranteId`, dinheiro em
centavos, pedidos com máquina de estados, pagamentos confirmados **somente por webhook**,
idempotência persistida, ledger de partida dobrada e conciliação.

---

## 1. Como rodar

### Opção A — Docker Compose (recomendado)

```bash
cp .env.example .env
docker compose up --build
```

Sobe Postgres, aplica migrações, roda o seed e inicia a API em `http://localhost:3000`.
Documentação interativa: `http://localhost:3000/api/docs`.

### Opção B — local

```bash
cp .env.example .env
npm install
npx prisma migrate deploy   # ou: npx prisma migrate dev
npm run prisma:seed
npm run start:dev
```

Requisitos: Node 20+ e PostgreSQL.

### Credenciais do seed

O seed **exige** a variável `SEED_PASSWORD` (não existe valor padrão) e, em
produção, ela precisa ter no mínimo 16 caracteres — sem isso o seed recusa a
execução.

| Perfil | E-mail | Senha |
|---|---|---|
| Cliente | `ana@exemplo.com` | valor de `SEED_PASSWORD` |
| Restaurante (OWNER) | `financeiro@cantina.com` | valor de `SEED_PASSWORD` |
| Entregador (ACTIVE) | `joao@entregador.com` | valor de `SEED_PASSWORD` |

IDs fixos do seed também são impressos ao rodar `npm run prisma:seed`
(ex.: `SEED_PASSWORD=SenhaForte123 npm run prisma:seed` em desenvolvimento).

---

## 2. Estrutura

```
backend/
├── prisma/
│   ├── schema.prisma          # domínio + enums + índices
│   ├── migrations/            # SQL versionado
│   └── seed.ts                # planos, restaurante, cliente, entregador
├── src/
│   ├── auth/                  # JWT, login por perfil, refresh rotativo
│   ├── common/                # erros, idempotência, rate limit, logs, utils
│   ├── config/                # validação de ambiente
│   ├── modules/
│   │   ├── restaurants/       # tenant, plano SaaS, equipe, subconta
│   │   ├── products/          # catálogo
│   │   ├── customers/         # perfil e endereços
│   │   ├── couriers/          # cadastro/aprovação de entregadores
│   │   ├── orders/            # pedidos, estados, estoque, expiração
│   │   ├── deliveries/        # ofertas, aceite, coleta, entrega
│   │   ├── payments/          # adapter de gateway, intents, estornos
│   │   ├── webhooks/          # recepção idempotente de eventos
│   │   ├── ledger/            # partida dobrada
│   │   ├── financial/         # extratos, saldo, repasses, conciliação
│   │   └── pricing/           # cálculo de taxa/remuneração (puro)
│   └── main.ts
└── test / *.spec.ts           # Jest
```

---

## 3. Endpoints principais (`/api/v1`)

Autenticação: `Authorization: Bearer <jwt>`; rotas financeiras exigem `Idempotency-Key`.

### Autenticação e contas
| Método | Rota | Quem |
|---|---|---|
| POST | `/auth/register` | público (cliente) |
| POST | `/auth/login` | público (cliente/restaurante/entregador/admin) |
| POST | `/auth/refresh` | público (rotaciona refresh token) |
| POST | `/auth/logout` | público (revoga refresh token) |
| POST | `/customers` | público (alias do registro) |
| GET/PATCH | `/customers/me` | cliente |
| GET/POST/PATCH/DELETE | `/customers/me/addresses` | cliente |
| POST | `/restaurants` | público (PJ + OWNER) |
| POST | `/restaurants/:id/login` | público |
| GET/PATCH | `/restaurants/me` | restaurante |
| GET | `/restaurants/me/plans` | restaurante |
| POST | `/restaurants/me/subscribe` | restaurante |
| POST | `/restaurants/me/subaccount/onboard` | restaurante |
| GET/POST/DELETE | `/restaurants/me/members` | restaurante |
| GET | `/restaurants`, `/restaurants/:id`, `/restaurants/:id/menu` | público |
| POST | `/couriers` | público |
| GET/PATCH | `/couriers/me` | entregador |
| GET/PATCH | `/admin` de entregadores (`/couriers`, `/couriers/:id/status`) | admin |

### Catálogo
| Método | Rota | Quem |
|---|---|---|
| GET | `/restaurants/me/products` | restaurante |
| POST | `/restaurants/me/products` | restaurante |
| PUT/PATCH | `/restaurants/me/products/:pid` | restaurante |
| DELETE | `/restaurants/me/products/:pid` | restaurante (soft delete) |

### Pedidos e entregas
| Método | Rota | Quem |
|---|---|---|
| POST | `/orders` (idempotente) | cliente |
| GET | `/orders`, `/orders/:id` | escopo do usuário |
| POST | `/orders/:id/accept`/`reject`/`preparing`/`ready`/`complete` | restaurante |
| POST | `/orders/:id/cancel` | cliente/restaurante (antes da coleta) |
| GET | `/deliveries/available`, `/deliveries/me` | entregador |
| POST | `/deliveries/:id/accept`/`pickup`/`deliver`/`refuse` | entregador |

Regras embutidas: preço recalculado no servidor, estoque transacional, distância por
haversine, aceite com prazo (`ORDER_ACCEPT_TIMEOUT_MINUTES`), coleta só com pedido `PRONTO`,
cancelamento pós-coleta bloqueado (RN-017).

### Pagamentos e financeiro
| Método | Rota | Quem |
|---|---|---|
| POST | `/payments/intents` (idempotente) | cliente |
| GET | `/payments/intents/:pid` | dono/restaurante/admin |
| POST | `/payments/:intentId/refunds` (idempotente) | restaurante/admin |
| GET | `/restaurants/me/financials/transactions` | restaurante |
| GET | `/couriers/me/financials/statement` | entregador |
| POST/GET | `/couriers/me/payouts` (POST idempotente) | entregador |
| GET | `/admin/financials/reconciliation` | admin |
| POST | `/webhooks/:provider` | público (token do provedor) |
| GET | `/health` | público |

---

## 4. Modelo financeiro implementado

Separação obrigatória (RN-001/RN-002):

1. **Alimentos** — cobrança direcionada à subconta do restaurante; 100% do valor pertence
   ao restaurante; a plataforma não retém comissão sobre alimentos.
2. **Entrega** — cobrança separada, paga pelo cliente **ou** pelo restaurante (RN-003/RN-005).
   O valor é recebido pela conta NEXUS e registrado como obrigação com o entregador.
3. **Split interno** — quando a entrega é concluída e a cobrança logística está confirmada,
   o ledger reconhece `OBLIGATION_COURIER → REVENUE_COURIER` (remuneração) e
   `OBLIGATION_COURIER → REVENUE_NEXUS` (taxa da plataforma), de forma idempotente
   (`providerTransactionId = nexus:settle:<pedido>`).
4. **Repasse (Fluxo D)** — o entregador solicita payout do saldo disponível; a transferência
   é enviada ao provedor e o ledger só debita `REVENUE_COURIER` quando o webhook
   `TRANSFER_CONFIRMED` chega (RN-009/RN-011).
5. **Estornos/chargeback** — geram lançamentos compensatórios (`ESTORNO`/`CHARGEBACK`),
   nunca exclusão. Estornos levam o intent a `PARTIALLY_REFUNDED`/`REFUNDED`; um
   chargeback confirmado pelo provedor leva a `CHARGEBACK` e reverte a receita
   proporcional (restaurante ou entregador + NEXUS), mantendo o histórico auditável.

### Por que não usar split do gateway no checkout?

No checkout o entregador ainda não foi escolhido, portanto a carteira de destino é
desconhecida. O backend segue o **Fluxo D** do documento (cobrança + repasse posterior),
que é suportado por Asaas/Pagar.me. O adapter já expõe `split` e a validação
`assertSplitWithinNet` (RN-004/RN-008), pronta para o modo com entregador definido.

### Fórmulas (`src/modules/pricing/pricing.ts`)

```
P = max(P_min, B + K·d) + T      // valor cobrado pela entrega
R = max(R_min, B_r + K_r·d)      // remuneração do entregador
plataforma = P - R               // nunca negativo
```

Exemplo do documento (d = 4 km, extras = R$1,00): `P = R$12,00`, `R = R$9,00`,
plataforma `R$3,00`. Os valores são configuráveis por restaurante em
`PATCH /restaurants/me` e validados (remuneração ≤ taxa).

---

## 5. Idempotência, webhooks e ledger

- `Idempotency-Key` é obrigatório em `POST /orders`, `/payments/intents`,
  `/payments/:id/refunds` e `/couriers/me/payouts`.
  - mesma chave + mesmo corpo ⇒ replay da resposta (`Idempotent-Replayed: true`);
  - mesma chave + corpo diferente ⇒ `409 IDEMPOTENCY_KEY_REUSED`;
  - requisição em andamento ⇒ `409 IDEMPOTENCY_IN_PROGRESS`.
- Webhooks são persistidos em `webhook_event` com `@@unique(provider, eventId)`;
  duplicatas são ignoradas e falhas podem ser reprocessadas (status `FAILED`).
- Pagamento só é marcado como pago em `PAYMENT_RECEIVED`/`PAYMENT_CONFIRMED` — nunca
  pelo retorno do app ou pela criação da cobrança.
- `PAYMENT_CHARGEBACK*` cria uma transação `CHARGEBACK` com lançamentos compensatórios
  idempotentes (`nexus:chargeback:<eventId>`) e marca o intent como `CHARGEBACK`.
- Todo lançamento é validado: débitos = créditos; senão `LEDGER_UNBALANCED`.
- Conciliação em `/admin/financials/reconciliation` aponta transações sem lançamento e
  o saldo da plataforma.

### Simular webhook (provider MOCK)

```bash
curl -X POST http://localhost:3000/api/v1/webhooks/mock \
  -H 'content-type: application/json' \
  -H 'x-mock-webhook-token: mock-webhook-token' \
  -d '{"id":"evt_1","event":"PAYMENT_RECEIVED","payment":{"id":"mock_pay_xxx"}}'
```

O `payment.id` é retornado na criação do intent. Reenviar o mesmo `evt_1` não duplica nada.

---

## 6. Segurança e LGPD

- Senhas com **bcrypt (12 rounds)**; JWT de 1h + refresh token rotativo armazenado como hash.
- Tokens e chaves de gateway nunca são persistidos em texto claro nem enviados ao app.
- Multi-tenant: `restauranteId` sempre derivado do token, nunca de parâmetro de rota.
- Logs estruturados em JSON com `requestId`, sem body/campos sensíveis.
- Rate limiting por IP/rota (em memória; trocar por Redis com múltiplas réplicas).
- Cabeçalhos de segurança, CORS configurável, validação rígida de DTOs
  (`whitelist`, `forbidNonWhitelisted`).
- Documentos (CPF/CNPJ), endereço e geolocalização são tratados como dados pessoais:
  coletar o mínimo, não logar, permitir exclusão de endereço.
- Nenhum dado de cartão trafega/persiste: tokenização é responsabilidade do gateway.

---

## 7. Testes e qualidade

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Cobertura atual: cálculo de taxa/remuneração e split (RN-004/008), máquina de estados de
pedido/entrega, e invariantes do ledger (partida dobrada, lançamento desbalanceado,
exemplo de split do documento).

CI: `.github/workflows/backend-ci.yml` roda lint, typecheck, testes, build, migrações,
seed e build da imagem Docker com Postgres 16.

> **Atenção ao regenerar o `package-lock.json`:** o CI usa npm do Node 22
> (npm 10). Valide com `npx -y npm@10 ci` antes de commitar. Detalhes e
> histórico das correções de CI/CD em [`docs/CI-CD.md`](../docs/CI-CD.md).

---

## 8. Limites conhecidos / próximos passos

- `PAGARME` e `MERCADO_PAGO` têm o adapter previsto, mas ainda não implementados
  (falha explícita no boot se selecionados).
- Onboarding Asaas envia o payload mínimo de `/accounts`; em produção é preciso completar
  dados cadastrais/fiscais exigidos pelo provedor e tratar `ACCOUNT_APPROVED` (já suportado).
- Fila assíncrona (BullMQ/SQS) para webhooks e notificações: hoje o processamento é
  síncrono com persistência e idempotência; o Redis do compose está reservado para essa
  evolução e para rate limiting distribuído.
- Notificações push/in-app, avaliações e cupons não fazem parte da especificação do PDF e
  não foram implementados.
- `ADMIN_PASSWORD` aceita texto (dev) ou hash bcrypt (`$2...`) — em produção use hash/cofre.
