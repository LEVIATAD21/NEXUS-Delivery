# NEXUS Delivery — contrato de integração do backend

Este documento orienta a integração do frontend com o backend que será desenvolvido separadamente. Os fluxos atuais usam dados locais/demonstrativos; nenhuma rota abaixo é considerada existente.

## Regras de integração

- O app comunica-se apenas com uma API HTTPS; nunca conecta diretamente ao banco de dados.
- A URL pública da API pode ser configurada em `EXPO_PUBLIC_API_URL`. Variáveis `EXPO_PUBLIC_*` são públicas e ficam embutidas no aplicativo.
- Segredos, credenciais de pagamento e chaves privadas ficam exclusivamente no servidor.
- O servidor é a fonte de verdade para preço, taxa, estoque, disponibilidade, cupons, cálculo do pedido e status de pagamento.
- Recalcular totais no servidor. Nunca confiar em valores enviados pelo app.
- Validar autorização em cada recurso e pedido; usuário só acessa seus próprios dados. Admin e entregador precisam de permissões separadas.
- Usar tokens de sessão de curta duração, rotação/expiração, recuperação segura de conta e limitação de tentativas. Não registrar tokens nem dados de pagamento nos logs.
- Pagamentos devem usar provedor/gateway; não armazenar número completo de cartão, CVV ou credenciais de pagamento.
- Endereços e localização são dados pessoais: solicitar consentimento/permissão quando necessário, coletar o mínimo e definir retenção/exclusão.
- Padronizar erros sem expor stack traces: `{ "code": "ERROR_CODE", "message": "Mensagem segura", "requestId": "..." }`.

## Recursos de API a implementar

| Domínio | Recursos sugeridos |
|---|---|
| Sessão | `POST /v1/auth/register`, `POST /v1/auth/login`, `POST /v1/auth/refresh`, `POST /v1/auth/logout`, `POST /v1/auth/password/forgot`, `POST /v1/auth/password/reset` |
| Perfil e endereços | `GET/PATCH /v1/me`, `GET/POST/PATCH/DELETE /v1/me/addresses` |
| Catálogo | `GET /v1/restaurants`, `GET /v1/restaurants/:id`, `GET /v1/restaurants/:id/products`, `GET /v1/products/:id` |
| Favoritos | `GET /v1/me/favorites`, `PUT/DELETE /v1/me/favorites/:itemId` |
| Carrinho e cupons | `POST /v1/quotes`, `POST /v1/coupons/validate` |
| Pedidos | `POST /v1/orders` com chave de idempotência, `GET /v1/orders`, `GET /v1/orders/:id`, `GET /v1/orders/:id/tracking`, `POST /v1/orders/:id/cancel` |
| Pagamentos | `POST /v1/orders/:id/payment-intent`, `GET /v1/payments/:id`; webhooks do provedor processados no servidor |
| Avaliações | `POST /v1/orders/:id/review` |
| Suporte | `POST /v1/support/tickets`, `GET /v1/support/tickets` |
| Notificações | `GET /v1/me/notifications`, `PATCH /v1/me/notifications/:id` |

## Contratos essenciais

- Dinheiro deve trafegar em centavos inteiros (ex.: `priceCents: 2590`), não em ponto flutuante.
- Cada item de pedido deve guardar snapshot do nome, preço unitário e quantidade no momento da compra.
- Ao criar pedido, o backend deve validar estoque e disponibilidade e reservar/baixar estoque de forma transacional.
- Criar pedido deve ser idempotente para evitar duplicidade em reenvios.
- Status de pagamento e entrega são alterados pelo servidor, não por controles no app.
- Estoque e preço apresentados no catálogo são informativos até a confirmação da cotação/pedido.
- Pagamento confirmado apenas por webhook validado do provedor; nunca pelo retorno visual do app.
- Paginação, ordenação, limites de consulta e rate limiting devem ser aplicados no servidor.

## Integração no frontend

1. Criar um cliente HTTP tipado e centralizado com timeout, tratamento de erros e cancelamento de requisições.
2. Criar tipos de DTO por recurso e mapear respostas da API para modelos de tela.
3. Substituir dados locais por estados de carregamento, sucesso, vazio, offline e erro com opção de tentar novamente.
4. Implementar autenticação e armazenamento de sessão usando armazenamento seguro apropriado à plataforma; nunca persistir senha.
5. Só remover os dados de demonstração depois que os contratos e ambientes de API estiverem funcionando.
6. Adicionar testes unitários de cálculo/validação e testes de integração dos fluxos críticos.

## Critério de pronto

A integração não está concluída até que autenticação, catálogo, disponibilidade, cálculo de preço, pedido, pagamento, cancelamento, tracking e privacidade sejam testados contra um backend de homologação. Este documento não afirma que as rotas já existam.
