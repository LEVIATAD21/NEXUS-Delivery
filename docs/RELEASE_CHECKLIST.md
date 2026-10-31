# NEXUS Delivery — checklist de preparação para publicação

Legenda: ⬜ pendente · 🟡 em andamento · ✅ concluído com evidência · 🔴 bloqueado.

## Frontend e qualidade
- ⬜ Instalar dependências de forma reproduzível e versionar o lockfile.
- ⬜ Passar TypeScript, lint, testes automatizados e build/export de produção.
- ⬜ Testar em Android físico e iPhone físico, telas pequenas, áreas seguras, teclado, conexão lenta e modo offline.
- ⬜ Verificar acessibilidade: contraste, tamanho de toque, leitor de tela, foco e textos escaláveis.
- ⬜ Substituir imagens remotas por assets licenciados/otimizados e definir ícone, splash e identidade final.
- ⬜ Verificar carregamento, imagens quebradas, estados vazios, erro e retry em todas as telas.
- ⬜ Remover controles de demonstração e dados fictícios da compilação de produção.

## Backend e segurança — responsabilidade da implementação backend
- ⬜ Integrar API HTTPS de homologação e produção, com segredos apenas no servidor.
- ⬜ Implementar autenticação real, recuperação de conta, autorização por recurso e rate limiting.
- ⬜ Validar preços, estoque, cupons, taxa de entrega e total exclusivamente no servidor.
- ⬜ Implementar pedidos idempotentes, transações de estoque e cancelamentos.
- ⬜ Integrar gateway de pagamento e confirmar pagamento por webhook verificado.
- ⬜ Implementar tracking confiável, notificações e observabilidade sem dados sensíveis.
- ⬜ Testar abuso de API, controle de acesso, sessões expiradas, validação de entrada e dependências vulneráveis.
- ⬜ Validar isolamento multi-tenant com testes negativos entre restaurantes.

## Financeiro e logística
- ⬜ CNPJ e conta principal aprovados pelo provedor.
- ⬜ Modelo de subcontas/BaaS autorizado formalmente.
- ⬜ Restaurantes aprovados como recebedores.
- ⬜ Modelo de recebimento dos entregadores validado, inclusive CPF/PJ.
- ⬜ Split habilitado e testado em ambiente de homologação.
- ⬜ Cobrança de alimentos isolada da logística.
- ⬜ Webhooks autenticados, persistidos e idempotentes.
- ⬜ Estornos, chargebacks e disputas testados.
- ⬜ Repasses e falhas de transferência testados.
- ⬜ Livro-razão e conciliação aprovados.
- ⬜ Pagamentos, liquidação e status de pedido mantidos separados.

## Operação e conformidade
- ⬜ Publicar política de privacidade e termos; definir retenção, exclusão e canal de suporte.
- ⬜ Revisar obrigações aplicáveis à LGPD, contratos, regras fiscais e legislação de entregas.
- ⬜ Preparar monitoramento de erros, métricas, alertas, backup e plano de rollback.
- ⬜ Configurar identificadores, ícones, splash, versionamento, assinatura e credenciais de distribuição.
- ⬜ Validar builds assinadas e o fluxo de submissão Android/iOS.
- ⬜ Executar testes de aceitação com usuários antes do lançamento.

**Status atual:** frontend demonstrativo com verificações automatizadas. Não é um release pronto para lojas ou operação comercial enquanto os itens aplicáveis não forem concluídos e comprovados. Consulte também [a especificação completa do backend](BACKEND_IMPLEMENTATION_SPEC.md).