# NEXUS Delivery — especificação completa do backend

> Documento de implementação para o backend independente do aplicativo. O frontend deste repositório não implementa nem substitui os serviços descritos aqui. Rotas, tabelas e eventos são contratos propostos: ainda precisam ser construídos, testados e documentados pelo backend.

## 1. Objetivo e limites do produto

O NEXUS é um SaaS multi-tenant de delivery para restaurantes. Cada restaurante contrata uma mensalidade e opera seu próprio catálogo, canal de pedidos, clientes, configurações e painel. Não existe comissão percentual sobre os alimentos vendidos no modelo comercial definido.

A logística NEXUS é opcional:
- O restaurante pode usar entregadores próprios.
- Pode solicitar entregadores parceiros da rede NEXUS.
- Parceiros podem atender vários restaurantes e, quando habilitados, serviços dedicados.
- A cobertura inicial é Queimados/RJ; expansão deve ser configurável por área.

O backend é a autoridade para identidade, permissões, preços, estoque, disponibilidade, frete, cupons, pedidos, pagamentos, repasses e auditoria. O app nunca acessa o banco diretamente.

## 2. Arquitetura recomendada

Começar como monólito modular com limites de domínio claros, API versionada e processamento assíncrono por fila. Não fragmentar em microsserviços antes de existir necessidade operacional.

Módulos:
1. Identity & Access — contas, sessões, autenticação e autorização.
2. Tenancy — restaurantes, membros, planos e isolamento multi-tenant.
3. Catalog — categorias, produtos, complementos, fotos, preços e disponibilidade.
4. Customer — perfil, endereços, preferências e favoritos.
5. Cart & Pricing — cotação, taxas, descontos e totalização.
6. Orders — criação, ciclo de vida, cancelamento e histórico.
7. Restaurant Operations — painel, aceite, preparo e expedição.
8. Delivery — áreas, cálculo de distância, despacho, ofertas e tracking.
9. Courier — cadastro, documentos, veículos, disponibilidade e extrato.
10. Payments — cobranças, provedores, webhooks, split, estornos e repasses.
11. Ledger & Reconciliation — livro-razão, conciliação e fechamento.
12. SaaS Billing — planos, assinaturas, faturas e inadimplência.
13. Notifications — push, e-mail, SMS/WhatsApp por provedor e preferências.
14. Support & Reviews — chamados, avaliações, denúncias e disputas.
15. Admin & Audit — operações internas, trilha de auditoria e relatórios.
16. Observability — logs, métricas, tracing, alertas e filas de falha.

## 3. Identidade, autenticação e autorização

Implementar:
- Cadastro e verificação de e-mail/telefone.
- Login, logout, renovação e revogação de sessão.
- Recuperação de senha com token de uso único, expiração e limitação de tentativas.
- Hash de senha com algoritmo moderno próprio para senhas; nunca armazenar senha reversível.
- MFA obrigatório para administradores internos e recomendado para contas de alto privilégio.
- Sessões e refresh tokens revogáveis; armazenar hash dos tokens quando aplicável.
- Rate limiting, proteção contra enumeração de contas e respostas que não revelem se um e-mail existe.
- Registro de dispositivos/sessões e encerramento remoto.

Papéis sugeridos:
- PLATFORM_OWNER / PLATFORM_ADMIN / PLATFORM_SUPPORT.
- RESTAURANT_OWNER / RESTAURANT_MANAGER / RESTAURANT_OPERATOR.
- CUSTOMER.
- COURIER.
- COURIER_REVIEWER / FINANCE_OPERATOR, conforme necessidade.

Permissões devem ser verificadas no servidor em toda rota e em todo objeto. Não confiar em role, tenantId, ownerId ou courierId enviados pelo cliente. Um usuário pode ter vínculo com mais de um restaurante; o contexto ativo deve ser validado no servidor.

## 4. Multi-tenant e isolamento

Toda entidade pertencente a um restaurante deve possuir tenantId/restaurantId e índices adequados. Em cada consulta, o backend deve aplicar o escopo do tenant a partir da identidade autenticada e das associações autorizadas.

Requisitos:
- Impedir leitura, alteração, exportação e exclusão cruzada entre restaurantes.
- Não aceitar tenantId do app como autorização.
- Isolar arquivos por tenant e validar autorização antes de emitir URL assinada.
- Testes automatizados negativos entre tenants para cada recurso crítico.
- Registrar ator, tenant, ação, recurso e horário na auditoria.
- Separar permissões da plataforma das permissões do restaurante.

## 5. Restaurante e assinatura SaaS

Cadastro/onboarding:
- Dados empresariais e responsáveis.
- Endereço e área atendida.
- Horários, feriados e status aberto/fechado.
- Preferências de entrega: própria ou logística NEXUS.
- Configuração de quem paga a entrega: cliente ou restaurante.
- Conta de recebimento e situação de aprovação pelo provedor, quando aplicável.

Planos iniciais propostos, sujeitos à validação comercial:
- Start: R$ 59,90/mês.
- Pro: R$ 89,90/mês.
- Business: R$ 149,90/mês.

O backend deve controlar limites e recursos por plano, período de teste, vencimento, cobrança, inadimplência, suspensão gradual e reativação. Mensalidade é receita SaaS separada das cobranças de alimentos e logística. Não aplicar comissão percentual sobre alimentos.

## 6. Catálogo e estoque

Recursos:
- CRUD de categorias, produtos, complementos e grupos de complementos.
- Fotos com armazenamento privado/público controlado, validação MIME/tamanho e processamento de imagem.
- Preço em centavos inteiros.
- Disponibilidade por produto, horário e estoque.
- Pausar produto, categoria ou loja.
- Opções obrigatórias/opcionais, limites mínimos/máximos e preço adicional.
- Histórico de alteração de preço/estoque para auditoria.

Na criação do pedido, validar preço e disponibilidade novamente e reservar/baixar estoque em transação. Definir política de liberação de reserva em falha, expiração ou cancelamento.

## 7. Cliente, endereço e privacidade

- Perfil, contatos verificados, endereços e favoritos.
- Validar CEP/endereço e coordenadas; não confiar apenas em geolocalização do aparelho.
- Guardar instruções de entrega com acesso restrito.
- Permitir consulta, correção e exclusão/exportação conforme política e obrigações legais.
- Consentimento e finalidade para localização; coletar apenas durante a necessidade operacional.
- Definir retenção de dados, anonimização e trilha de solicitações LGPD.
- Não expor endereço completo do cliente a usuários sem necessidade operacional.

## 8. Cotação, carrinho e precificação

Criar endpoint de cotação no servidor. O app envia identificadores e quantidades; o servidor consulta os valores oficiais.

A cotação deve devolver:
- Itens, quantidades, preço unitário e adicionais.
- Subtotal dos alimentos.
- Desconto/cupom aplicado e motivo.
- Taxa de entrega e pagador (cliente ou restaurante).
- Total do cliente.
- Prazo estimado e validade da cotação.
- Identificador/versão da cotação.

Regras:
- Valores monetários em centavos inteiros (BIGINT ou NUMERIC), nunca float.
- Recalcular todos os componentes no backend.
- Validar restaurante, estoque, horário, área atendida e endereço.
- Uma cotação expirada deve ser refeita.
- Não aceitar totalAmount, deliveryFee, discount ou platformFee como valores confiáveis do app.
- Registrar snapshot dos preços e das configurações relevantes no pedido.

## 9. Pedidos e ciclo operacional

Fluxo sugerido:
1. Cliente solicita cotação.
2. Backend valida carrinho, restaurante, endereço, estoque e frete.
3. Cliente confirma; backend cria pedido idempotente e reserva estoque.
4. Pagamento é iniciado conforme método e política do restaurante.
5. Restaurante aceita ou recusa dentro do prazo configurado.
6. Restaurante prepara e marca pronto.
7. Entrega própria ou despacho NEXUS é acionado.
8. Coleta, transporte e entrega são registrados.
9. Pedido é concluído; pagamento e liquidação seguem estados financeiros próprios.
10. Cliente pode avaliar e abrir chamado.

Estados de pedido sugeridos:
CREATED, AWAITING_PAYMENT, CONFIRMED, ACCEPTED_BY_RESTAURANT, PREPARING, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, CANCELLED, REJECTED, EXPIRED.

Definir transições permitidas, ator autorizado, motivo, timestamp e política de cancelamento/reembolso. Não permitir que o app altere diretamente estados críticos. Pedido entregue não significa pagamento liquidado.

## 10. Logística NEXUS e entregadores parceiros

Cadastro:
- Identidade e contatos.
- Documentos exigidos para o tipo de veículo/operação.
- Veículo, placa e dados de habilitação quando aplicável.
- Contato de emergência.
- Dados de recebimento e onboarding financeiro.
- Aceite de termos e análise documental.
- Status: DRAFT, PENDING_REVIEW, APPROVED, REJECTED, SUSPENDED.

Disponibilidade:
- Parceiro escolhe ficar online/offline.
- Capturar localização somente durante disponibilidade/entrega e conforme política informada.
- Ofertas devem informar distância aproximada, remuneração estimada, coleta/destino em nível suficiente e prazo.
- Aceitar ou recusar é decisão do parceiro; não aplicar punição automática por recusa.
- Considerar distância, área, veículo, capacidade, disponibilidade e pedidos simultâneos.

Despacho:
- Criar oferta com timeout.
- Reofertar em recusa/timeout.
- Impedir dupla atribuição concorrente com lock/transação.
- Ter estados SEARCHING, OFFERED, ACCEPTED, ARRIVED_AT_PICKUP, PICKED_UP, IN_TRANSIT, DELIVERED, CANCELLED, EXPIRED, NO_COURIER_AVAILABLE e DISPUTED.
- Prova de entrega pode usar PIN, foto ou confirmação, com acesso e retenção controlados.
- Suporte e contestação devem permitir revisão humana.

Preço logístico inicial é hipótese de piloto, não preço de mercado comprovado:
- Tarifa-base ao cliente: R$ 4,00.
- Parcela por km ao cliente: R$ 1,80.
- Mínimo ilustrativo: R$ 8,50.
- Remuneração-base do parceiro: R$ 4,00.
- Parcela por km de entrega: R$ 1,50.
- Adicional de aproximação calculado separadamente.
Esses valores devem ser configuráveis, testados e aprovados antes de operação real. Definir fonte de distância (rota viária, não linha reta), arredondamento, distância mínima/máxima, cancelamento e espera.

## 11. Pagamentos e modelo financeiro híbrido

Separar três fluxos:
A. Alimentos: recebimento destinado ao restaurante; NEXUS não retém comissão percentual sobre a venda.
B. Logística paga pelo cliente: cobrança conforme arranjo autorizado, com distribuição ao parceiro e à plataforma.
C. Logística paga pelo restaurante: cobrança do restaurante conforme configuração e distribuição/repasse ao parceiro e à plataforma.
D. Mensalidade SaaS: cobrança separada à conta principal NEXUS.

O backend deve registrar, por pedido, quem paga a entrega e um snapshot da regra vigente no momento da confirmação. Não cobrar a taxa duas vezes.

Provedor:
- Criar uma interface/adaptador de provedor para não acoplar regras de negócio a um único gateway.
- Avaliar formalmente Asaas, Pagar.me e Mercado Pago.
- Confirmar por escrito elegibilidade de PJ/CPF, subcontas, split, taxas, prazos, estorno, chargeback, saldo e repasse.
- Não presumir que entregador pessoa física pode ser subconta/recebedor no provedor escolhido.
- Operação real depende de CNPJ/conta principal, onboarding e aprovação contratual/regulatória do provedor.
- Desenvolver e testar em sandbox antes de habilitar produção.

Operações do domínio financeiro:
- Onboarding de restaurante e entregador.
- Criar intenção/cobrança.
- Consultar transação.
- Criar split quando permitido.
- Solicitar estorno total/parcial.
- Tratar chargeback/disputa.
- Transferir/repassar saldo.
- Consultar extrato e conciliar.
- Desativar payout/refund automático até homologação completa.

Estados de pagamento separados do pedido:
CREATED, PENDING, AUTHORIZED, PAID, FAILED, CANCELLED, PARTIALLY_REFUNDED, REFUNDED, CHARGEBACK, DISPUTED.
Estados de liquidação/repasse separados: PENDING, PROCESSING, SETTLED, FAILED, REVERSED.

## 12. Livro-razão, split e conciliação

- Livro-razão imutável com partidas dobradas.
- Valores sempre em centavos; moeda BRL explícita.
- Correções por lançamentos de reversão, nunca editar lançamento financeiro já confirmado.
- Separar valores de alimentos, logística, receita SaaS, remuneração do parceiro, taxas do provedor, estornos e chargebacks.
- Cada lançamento referencia pedido, pagamento, recebedor, provedor e evento de origem.
- Webhooks podem chegar repetidos ou fora de ordem: deduplicar por ID externo e processar de forma idempotente.
- Persistir evento recebido antes do processamento assíncrono.
- Fila com retry exponencial e dead-letter queue.
- Conciliação periódica entre ledger interno, cobranças, splits, transferências e extratos do provedor.
- Relatórios de divergência e fluxo de resolução com operador autorizado.
- Não usar saldo devido ao entregador para financiar despesas da plataforma.

## 13. Webhooks e eventos

Endpoint de webhook deve:
- Validar assinatura/token conforme documentação do provedor.
- Rejeitar payload inválido e limitar tamanho.
- Persistir o evento original com metadados mínimos e controle de acesso.
- Deduplicar pelo identificador externo do evento.
- Responder rapidamente após persistência e processar em fila.
- Ser idempotente, tolerar repetição e não depender da ordem de chegada.
- Não confiar apenas no status informado pelo frontend.
- Consultar o provedor para confirmar transações de alto impacto quando necessário.

Eventos internos sugeridos:
customer.created, restaurant.approved, catalog.product.updated, inventory.changed, quote.created, order.created, order.accepted, order.cancelled, payment.paid, payment.failed, payment.refunded, courier.offer.created, courier.offer.accepted, delivery.picked_up, delivery.delivered, payout.settled, subscription.past_due.

## 14. Notificações, suporte e avaliações

- Preferências por categoria e canal.
- Push com token de dispositivo revogável; não incluir dados sensíveis em payload.
- Notificações transacionais de pedido, pagamento e entrega.
- Retentativas e registro de entrega/erro do provedor.
- Avaliação vinculada a pedido concluído, com política contra abuso.
- Chamados com categoria, prioridade, anexos controlados, responsável e histórico.
- Disputa de entrega/pagamento com evidências e trilha de auditoria.

## 15. Painéis e operações administrativas

Painel do restaurante:
- Resumo de pedidos, fila, catálogo, estoque, horários, equipe, clientes, cupons e relatórios.
- Controle de permissões por funcionário.
- Configuração de logística e pagador da entrega.
- Extrato de pedidos e cobranças, sem acesso a dados de outros tenants.

Painel do entregador:
- Cadastro e documentos, status de aprovação, disponibilidade, ofertas, entregas ativas, histórico, extrato, repasses e suporte.

Painel da plataforma:
- Onboarding e revisão de restaurantes/parceiros.
- Gestão de planos, assinaturas e inadimplência.
- Monitoramento de pedidos, entregas e incidentes.
- Financeiro, conciliação, reembolsos e disputas com permissões segregadas.
- Auditoria e relatórios.
Ações administrativas sensíveis exigem motivo, ator, permissão reforçada e log imutável.

## 16. Modelo de dados mínimo

Entidades sugeridas (nomes podem mudar na implementação):
- users, credentials, sessions, verification_tokens, roles, permissions, user_roles.
- restaurants, restaurant_members, restaurant_settings, restaurant_service_areas.
- plans, subscriptions, subscription_invoices.
- customers, customer_addresses, favorites.
- categories, products, product_options, product_option_items, inventory_movements, media_assets.
- quotes, quote_items, coupons, coupon_redemptions.
- orders, order_items, order_status_history, order_cancellations.
- couriers, courier_documents, courier_vehicles, courier_availability, courier_locations.
- delivery_jobs, delivery_offers, delivery_events, proof_of_delivery.
- provider_accounts, payment_intents, payment_transactions, payment_splits, payment_webhooks.
- financial_ledger, financial_entries, courier_payouts, refunds, chargebacks.
- reconciliation_runs, reconciliation_items.
- notifications, device_tokens, support_tickets, support_messages, reviews.
- audit_logs, idempotency_keys, outbox_events.

Definir PKs não enumeráveis publicamente, FKs, índices, constraints, unique constraints e política de retenção. Dados de documento e credenciais exigem criptografia e acesso restrito.

## 17. API REST sugerida

Prefixo: /api/v1. Publicar OpenAPI/Swagger versionado e contratos de erro estáveis.

Autenticação:
- POST /auth/register
- POST /auth/login
- POST /auth/refresh
- POST /auth/logout
- POST /auth/password/forgot
- POST /auth/password/reset
- GET /me
- PATCH /me

Restaurantes e catálogo:
- GET /restaurants
- GET /restaurants/{restaurantId}
- GET /restaurants/{restaurantId}/catalog
- POST/PATCH/DELETE /restaurant/products
- POST/PATCH /restaurant/orders/{orderId}/accept
- POST /restaurant/orders/{orderId}/reject
- POST /restaurant/orders/{orderId}/ready

Cliente:
- GET/POST/PATCH/DELETE /me/addresses
- GET/PUT/DELETE /me/favorites/{itemId}
- GET /me/orders
- GET /orders/{orderId}

Cotação e pedidos:
- POST /quotes
- POST /orders (Idempotency-Key obrigatório)
- POST /orders/{orderId}/cancel
- GET /orders/{orderId}/tracking
- POST /orders/{orderId}/reviews

Entregador:
- POST /couriers/onboarding
- GET/PATCH /couriers/me
- POST /couriers/me/availability
- GET /couriers/me/offers
- POST /couriers/me/offers/{offerId}/accept
- POST /couriers/me/offers/{offerId}/decline
- POST /couriers/me/deliveries/{deliveryId}/events
- GET /couriers/me/statement
- GET /couriers/me/payouts

Financeiro:
- POST /financial/restaurants/onboarding
- POST /financial/couriers/onboarding
- POST /payments/intents
- GET /payments/{paymentId}
- POST /payments/{paymentId}/refunds (permissão financeira)
- GET /restaurants/me/financial/statement
- POST /webhooks/{provider}

SaaS:
- GET /plans
- GET /restaurants/me/subscription
- POST /restaurants/me/subscription/checkout
- POST /restaurants/me/subscription/cancel

Admin:
- Endpoints /admin/* com RBAC específico, MFA e auditoria obrigatória.

Os endpoints são sugestões de contrato, não rotas existentes. Definir paginação por cursor, filtros permitidos, limites, códigos HTTP, validação de schema e política de versionamento.

## 18. Contrato de resposta e erros

Resposta de erro padronizada:
{
  "error": {
    "code": "RESOURCE_NOT_AVAILABLE",
    "message": "Não foi possível concluir a solicitação.",
    "requestId": "identificador-de-rastreio",
    "details": []
  }
}

Não retornar stack trace, SQL, segredo, informação de outro tenant ou motivo sensível de autenticação. Documentar códigos de erro estáveis para o frontend.

## 19. Requisitos não funcionais e segurança

- HTTPS obrigatório; HSTS na borda.
- Segredos em secret manager, nunca no app, repositório, logs ou variáveis EXPO_PUBLIC_*.
- Criptografia em trânsito e em repouso; criptografia de campos sensíveis.
- Validação de entrada e saída, proteção contra SQL injection, XSS, SSRF, CSRF quando aplicável e upload malicioso.
- Rate limit por IP, usuário, tenant e endpoint.
- CORS restrito para clientes web; mobile não depende de CORS.
- RBAC/ABAC e princípio do menor privilégio.
- Logs estruturados com redaction de dados pessoais e tokens.
- Backup automático, teste de restauração, RPO/RTO definidos.
- Métricas, tracing, alertas, health checks e runbooks.
- Filas resilientes, retry com backoff e DLQ.
- Migrações versionadas e rollback planejado.
- Testes unitários, integração, contrato, concorrência, carga e segurança.
- SAST, análise de dependências, secret scanning e revisão de permissões.
- Plano de resposta a incidentes e rotação de credenciais.

## 20. Testes obrigatórios antes de produção

- Tentativas de acessar recursos de outro cliente/restaurante.
- Pedido duplicado por retry e concorrência de checkout.
- Alteração de preço/estoque entre cotação e confirmação.
- Loja fechada, produto indisponível e área não atendida.
- Cupom expirado, limite atingido e abuso de cupom.
- Pagamento pendente, aprovado, recusado, duplicado e webhook repetido.
- Webhook falso, assinatura inválida e evento fora de ordem.
- Estorno total/parcial e chargeback.
- Split divergente, recebedor bloqueado e transferência falha.
- Entregador offline, recusa, timeout, dupla oferta e ausência de parceiro.
- Cancelamento antes/depois da coleta e disputa de entrega.
- Conciliação com divergência e reprocessamento seguro.
- Sessão expirada, refresh reutilizado, brute force e recuperação de conta.
- Exclusão/retificação de dados e trilha LGPD.
- Restauração de backup e rollback de release.

## 21. Critérios de aceite para produção

- [ ] CNPJ e conta principal aprovados pelo provedor.
- [ ] Modelo de subcontas/BaaS autorizado formalmente.
- [ ] Restaurantes aprovados como recebedores.
- [ ] Modelo de recebimento dos entregadores validado, inclusive CPF/PJ.
- [ ] Split habilitado e testado em sandbox e homologação.
- [ ] Cobrança de alimentos isolada da logística.
- [ ] Webhooks autenticados, persistidos e idempotentes.
- [ ] Estornos, chargebacks e disputas testados.
- [ ] Repasses, falhas e conciliação de transferências testados.
- [ ] Livro-razão e conciliação aprovados.
- [ ] Isolamento multi-tenant e RBAC testados.
- [ ] Contratos, política de privacidade, LGPD e regras fiscais revisados.
- [ ] Monitoramento, backup, recuperação e resposta a incidentes testados.
- [ ] Testes de aceitação ponta a ponta concluídos.

**Legenda do checklist:** ⬜ pendente · 🟡 em andamento · ✅ concluído com evidência · 🔴 bloqueado.

Nenhum item deve ser marcado como concluído apenas porque existe código ou documentação. Exigir evidência de teste, aprovação ou validação operacional correspondente.

## 22. Ordem recomendada de implementação

1. Fundação: ambiente, banco, migrações, logs, CI, OpenAPI e configuração segura.
2. Identity: usuários, sessões, recuperação e RBAC.
3. Tenancy: restaurantes, membros e isolamento multi-tenant.
4. Catálogo: produtos, opções, estoque e painel de gestão.
5. Cliente: perfil, endereços e favoritos.
6. Pricing: cotação, cupons, taxa e snapshot.
7. Orders: pedido idempotente, transições e painel do restaurante.
8. Delivery: cadastro, despacho, tracking e prova de entrega.
9. Payments: sandbox, adaptador de provedor, webhooks e ledger.
10. SaaS billing: planos, assinaturas e inadimplência.
11. Notificações, suporte, avaliações e relatórios.
12. Segurança, carga, conciliação, homologação e piloto controlado.

**Regra de integração com o frontend:** disponibilizar primeiro ambiente de homologação e OpenAPI atualizado. O frontend será conectado por adaptadores de API, sem acesso direto ao banco e sem guardar segredos.