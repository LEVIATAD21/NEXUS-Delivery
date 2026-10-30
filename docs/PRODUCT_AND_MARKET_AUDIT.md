# NEXUS Delivery — auditoria de produto, mercado e modelo comercial

Data da pesquisa: 30/10/2026  
Escopo: pesquisa pública sobre plataformas de delivery no Brasil e recomendações para o NEXUS.  
Nota: reclamações públicas são relatos individuais e não representam, isoladamente, frequência ou prova de falha sistêmica.

## 1. Referências públicas de taxas

A página oficial de planos do iFood consultada nesta data apresenta:
- Plano Básico: 12% de comissão, 3,2% para pedidos pagos pelo iFood e R$ 110/mês quando o faturamento mensal ultrapassa R$ 1.800.
- Plano Entrega: 23% de comissão, 3,2% para pedidos pagos pelo iFood e R$ 150/mês quando o faturamento mensal ultrapassa R$ 1.800.

A página oficial específica de entregas apresenta 3,5% de taxa de pagamento online para ambos os planos, em vez de 3,2%. Essa divergência deve ser explicitada: os valores comerciais efetivos precisam ser confirmados no contrato e no Portal do Parceiro, não presumidos por uma tabela pública.

Fontes:
- https://parceiros.ifood.com.br/restaurante/planos-ifood
- https://parceiros.ifood.com.br/restaurante/como-funciona/entregas
- https://blog-parceiros.ifood.com.br/taxas-ifood/

A página oficial da Rappi para restaurantes informa que a comissão varia por país e que o percentual exato é apresentado durante o cadastro. Não devemos anunciar uma taxa universal sem proposta/contrato aplicável à região:
- https://merchants.rappi.com/pt-br/quanto-a-rappi-cobra-dos-restaurantes

## 2. Dores e riscos a endereçar

### Para restaurantes
- Custo variável por pedido e dificuldade de prever a margem líquida.
- Dificuldade de conciliar comissão, pagamento, promoções, logística e repasses.
- Risco operacional quando há bloqueio de conta ou retenção de repasses sem explicação suficientemente específica para o parceiro.
- Dependência de um canal de aquisição externo e dificuldade de manter relacionamento direto com clientes.
- Necessidade de logística própria ou contratação de entregadores quando a plataforma não fornece entrega.

Há reclamações públicas no Reclame Aqui relatando bloqueios e retenção de repasses. Elas devem ser tratadas como casos relatados, não como estatística representativa:
- https://www.reclameaqui.com.br/ifood/bloqueio-de-repasse-e-dificuldade-de-acesso-a-conta-apos-encerramento-de-parceria-com-o-ifood_jW0g8-2IyyhYno2u/
- https://www.reclameaqui.com.br/ifood/repasse-retido-e-falta-de-retorno-do-ifood-para-resolucao-de-chamados-aber_BFiKLz_Gh5ayRCPB/

### Para consumidores
- Cancelamentos, atrasos, reembolsos e dificuldade de resolver problemas de entrega.
- Taxas adicionais e valor total que precisam estar visíveis antes da confirmação.
- Divergências entre disponibilidade exibida e disponibilidade real do restaurante.

O Procon-SC publicou alerta sobre valor mínimo em delivery e registrou reclamações relacionadas a entrega e cancelamentos:
- https://www.procon.sc.gov.br/procon-sc-alerta-exigir-valor-minimo-para-delivery-de-comida-e-proibido/

### Para entregadores
- Renda líquida imprevisível quando distância, espera, deslocamento de retorno e custos do veículo não são considerados.
- Falta de transparência sobre valor, rota, distância e condições antes de aceitar.
- Segurança, suporte em incidentes e tratamento justo em bloqueios ou contestações.

Esses pontos são riscos de desenho de produto que o NEXUS deve validar com entrevistas e dados locais; não são apresentados aqui como uma classificação estatística do setor.

## 3. Proposta comercial do NEXUS

Princípio: a plataforma não deve cobrar comissão percentual sobre cada venda do restaurante. O estabelecimento paga uma assinatura fixa e previsível pelo software, enquanto custos de terceiros são discriminados separadamente.

### Modelo recomendado para piloto
1. Assinatura mensal fixa por loja, com preço e limites publicados antes da contratação.
2. Sem comissão percentual do NEXUS sobre o valor dos pedidos.
3. Taxas do gateway de pagamento cobradas pelo próprio provedor ou repassadas pelo valor efetivo, sem margem escondida.
4. Entrega definida pelo restaurante ou contratada como serviço opcional, com preço apresentado antes do pedido.
5. Sem taxa de adesão surpresa, multa escondida ou retenção de saldo do restaurante como mecanismo comercial.
6. Cancelamento simples da assinatura e exportação dos dados da loja.
7. Painel financeiro que mostre pedido bruto, desconto, taxa do gateway, entrega, estorno e valor líquido, cada linha com origem e comprovante.

A assinatura fixa não torna o serviço gratuito: hospedagem, suporte, mensagens, mapas, antifraude, armazenamento, pagamentos e atendimento geram custos. O preço precisa cobrir esses custos com margem sustentável.

## 4. Simulação de impacto — exemplo ilustrativo

Para R$ 10.000 em pedidos no mês, se todos fossem pagos online:
- iFood Básico: 12% + 3,2% = R$ 1.520 em taxas variáveis, antes da mensalidade aplicável.
- iFood Entrega: 23% + 3,2% = R$ 2.620 em taxas variáveis, antes da mensalidade aplicável.

Se a taxa de pagamento online aplicável ao contrato fosse 3,5%, os totais variáveis seriam R$ 1.550 e R$ 2.650. A divergência entre as páginas oficiais torna obrigatório confirmar o contrato específico.

No NEXUS, a receita da plataforma seria a assinatura contratada, não uma porcentagem do pedido. O restaurante ainda arcaria com custos próprios de operação, entrega e processamento de pagamento, que precisam ser mostrados separadamente.

## 5. Diferenciais que precisam virar funcionalidades

- Extrato financeiro por pedido, com memória de cálculo e exportação CSV.
- Histórico de alterações de preço, estoque, taxas e dados bancários.
- Regras claras de cancelamento, reembolso, contestação e prazo de repasse.
- Canal de suporte humano com protocolo, prazo de resposta e histórico.
- Portabilidade dos dados da loja e exportação de clientes apenas com base legal e consentimento quando necessário.
- Avaliações com resposta do estabelecimento e moderação transparente.
- Transparência para o consumidor: subtotal, entrega, descontos e total antes de confirmar.
- Para entregadores: valor, distância estimada, destino e condições da oferta antes do aceite; suporte de emergência e contestação.
- Painel de disponibilidade para pausar pedidos e atualizar estoque sem depender do suporte.

## 6. Riscos de negócio do modelo de assinatura

- Receita recorrente pode ser baixa no início se houver poucas lojas.
- Lojas pequenas podem não aceitar mensalidade antes de comprovar aumento de vendas.
- Uma assinatura muito barata pode não pagar suporte e infraestrutura.
- Sem rede de entregadores, a experiência pode ser inconsistente em áreas sem logística própria.
- Um marketplace novo não tem automaticamente o volume de consumidores de concorrentes estabelecidos.

Mitigações: começar em uma área pequena, validar demanda real, oferecer período piloto com condições explícitas, medir custo por loja ativa, manter opção de entrega própria e não prometer volume de pedidos.

## 7. Critérios para afirmar que o NEXUS é mais transparente

- O lojista consegue calcular o custo total antes de contratar.
- Não existe comissão percentual oculta sobre vendas.
- O extrato explica cada centavo debitado ou estornado.
- Nenhum saldo é retido sem motivo documentado, processo de contestação e prazo de revisão.
- O cliente vê o total antes de confirmar.
- O entregador vê as condições econômicas antes de aceitar.
- A loja pode exportar seus dados e encerrar a assinatura sem perder acesso ao histórico financeiro legalmente necessário.

## 8. Fontes e limites

Fontes consultadas em 30/10/2026. Valores de plataformas podem mudar por região, modalidade, contrato e campanha. Reclamações individuais não permitem estimar prevalência. Antes de lançar o NEXUS, entrevistar restaurantes, consumidores e entregadores da região de Queimados e validar os custos reais de operação.
