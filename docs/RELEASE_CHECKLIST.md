# Checklist de preparação para publicação

## Evidências já confirmadas no GitHub Actions

Snapshot do commit 67f17bd em 2 de novembro de 2026.

- [x] Instalação reproduzível com npm ci no frontend e no backend.
- [x] Backend: Prisma Client, migrations, lint, TypeScript, testes unitários, build e seed passaram.
- [x] Frontend checks passaram no workflow do commit.
- [x] Build da imagem Docker do backend passou.
- [x] API e PostgreSQL do ambiente isolado de carga iniciaram e passaram no health check.
- [x] Smoke test autenticado passou.
- [x] Teste de escrita de pedidos com 25 VUs passou, com zero falhas HTTP e 100% dos checks funcionais.
- [ ] Baseline de leitura/autenticação com 100 VUs: falhou no P95 de login (~5.448 ms).
- [ ] Diagnóstico single-host de até 1.000 VUs: interrompido com ~200 VUs ativos e ~5,08% de falhas HTTP.
- [ ] Teste distribuído de 10.000 VUs: ainda não configurado nem executado.

Os itens aprovados acima representam checks de CI e cenários de teste específicos; não significam que o aplicativo esteja pronto para publicação ou que o NEXUS suporte 10.000 usuários.

## Frontend e qualidade

- [x] Validar npm ci e lockfile do frontend no CI.
- [x] Validar TypeScript, configuração Expo e Expo Doctor no workflow de frontend.
- [ ] Executar suíte completa de testes de unidade, integração e fluxos críticos do frontend.
- [ ] Executar build/export de produção e validar os artefatos finais.
- [ ] Testar em Android físico e iPhone físico, telas pequenas, áreas seguras, teclado, conexão lenta e modo offline.
- [ ] Verificar acessibilidade: contraste, tamanho de toque, leitor de tela, foco e textos escaláveis.
- [ ] Substituir imagens remotas por assets licenciados/otimizados e definir ícone, splash e identidade final.
- [ ] Verificar carregamento, imagens quebradas, estados vazios, erro e retry em todas as telas.
- [ ] Remover controles de demonstração e dados fictícios da compilação de produção.

## Backend e segurança

- [x] Validar npm ci, Prisma Client, migrations, lint, TypeScript, testes unitários, build e seed de demonstração no CI.
- [x] Implementar no backend autenticação JWT e fluxo de refresh token; a integração real do frontend permanece pendente.
- [x] Implementar no backend preço recalculado no servidor e transação de estoque para criação de pedidos.
- [x] Implementar no backend pedidos idempotentes, estados e cancelamentos; falta concluir validação de carga e E2E abrangentes.
- [ ] Integrar API HTTPS de homologação e produção, com segredos apenas no servidor.
- [ ] Integrar autenticação real ao frontend e implementar recuperação de conta.
- [ ] Implementar rate limiting distribuído para múltiplas réplicas; o guard atual é por processo.
- [ ] Validar preços, estoque, cupons, taxa de entrega e total exclusivamente no servidor; a validação de cupons ainda precisa ser concluída.
- [ ] Integrar gateway de pagamento de produção e confirmar pagamento por webhook verificado.
- [ ] Implementar tracking confiável, notificações e observabilidade sem dados sensíveis.
- [ ] Testar abuso de API, controle de acesso, sessões expiradas, validação de entrada e dependências vulneráveis.
- [ ] Resolver as vulnerabilidades transitivas pendentes do toolchain Expo SDK 54.
- [ ] Executar revisão de segurança e testes de autorização em todos os endpoints.

## Operação e conformidade

- [ ] Publicar política de privacidade e termos; definir retenção, exclusão e canal de suporte.
- [ ] Revisar obrigações aplicáveis à LGPD e às lojas de aplicativos.
- [ ] Preparar monitoramento de erros, métricas, alertas, backup e plano de rollback.
- [ ] Criar staging com topologia próxima à produção.
- [ ] Configurar API em múltiplas réplicas, banco independente, cache e filas quando necessários.
- [ ] Configurar identificadores, ícones, splash, versionamento, assinatura e credenciais de distribuição.
- [ ] Validar builds assinadas e o fluxo de submissão Android/iOS.
- [ ] Executar testes de aceitação com usuários antes do lançamento.
- [ ] Executar e aprovar três testes distribuídos de 10.000 VUs.
- [ ] Testar backup, restauração, failover e resposta a incidentes.

**Status atual:** o backend passa pela etapa de qualidade e a imagem Docker foi construída no CI. O frontend continua demonstrativo em fluxos de conta, pagamento e tracking. Os testes de carga recentes reprovaram no login a 100 VUs e nas falhas HTTP do diagnóstico single-host. O NEXUS não está aprovado para lançamento comercial nem para a meta de 10.000 usuários até que as pendências deste checklist sejam concluídas.
