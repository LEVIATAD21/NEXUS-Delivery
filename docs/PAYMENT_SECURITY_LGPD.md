# NEXUS Delivery — Segurança de pagamentos e privacidade

## Princípio
O aplicativo não deve coletar ou armazenar dados completos de cartão desnecessariamente nem provar titularidade apenas comparando nomes. Usar provedor de pagamento confiável, tokenização e autenticação do emissor quando disponível.

## Cartões
- [ ] Usar checkout/tokenização do provedor; nunca registrar PAN completo, CVV, credenciais bancárias ou imagens de cartão em logs/banco da NEXUS.
- [ ] Integrar autenticação reforçada do emissor/provedor, por exemplo fluxo compatível com 3-D Secure quando suportado.
- [ ] Validar no backend os resultados do provedor; nunca confiar apenas em resposta do aplicativo.
- [ ] Aplicar antifraude proporcional ao risco e permitir revisão/contestação de falsos positivos.
- [ ] Definir tratamento de cartões de terceiros e divergência de nomes com o provedor e assessoria jurídica; uma selfie isolada não comprova titularidade.
- [ ] Não exigir selfie em todo pagamento como substituto da autenticação bancária; usar verificação adicional conforme risco e suporte do provedor.

## Biometria e LGPD
Dados biométricos vinculados a uma pessoa são dados pessoais sensíveis. Antes de lançar reconhecimento facial:
- [ ] Documentar finalidade, necessidade, proporcionalidade e base legal aplicável com orientação especializada.
- [ ] Avaliar impacto de privacidade, controles de acesso e resposta a incidentes.
- [ ] Preferir fornecedor especializado que retorne resultado mínimo sem repassar templates biométricos à NEXUS.
- [ ] Definir retenção mínima, exclusão, transparência e canal para direitos dos titulares.
- [ ] Explicar quando câmera/localização será usada e limitar o rastreamento ao contexto necessário.

## Estado atual
A tela paymentIdentity é apenas uma prévia visual. Não abre câmera, não coleta biometria, não valida identidade nem autoriza pagamento. O checkout é demonstrativo e não deve processar transações reais antes da integração com provedor e backend.