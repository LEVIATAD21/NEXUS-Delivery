# NEXUS Delivery — checklist mestre de prontidão para 10.000 usuários

> Documento operacional principal para preparação, validação, segurança, escalabilidade e lançamento. Atualizar este arquivo conforme cada item seja implementado e validado.
>
> **Meta:** 10.000 sessões autenticadas simultâneas, usando o aplicativo e executando fluxos reais de navegação e operação, com integridade dos pedidos, pagamentos e dados.
>
> **Não existe garantia literal de que nenhum usuário jamais terá falha de acesso.** A meta de engenharia é reduzir os pontos únicos de falha, definir limites mensuráveis, detectar degradação cedo e demonstrar recuperação em testes reproduzíveis.

## 0. Como interpretar este checklist

- [x] **Concluído com evidência:** implementação ou execução especificamente indicada foi confirmada.
- [ ] **Pendente:** ainda precisa ser implementado, configurado, medido ou comprovado.
- **Implementado ≠ aprovado para produção:** código existente pode continuar precisando de integração, testes de carga, revisão de segurança e operação real.
- **Falha de teste não deve ser marcada como concluída:** uma execução que inicia corretamente e depois falha é evidência diagnóstica, não aprovação.
- **Não presumir:** nenhum endpoint, segredo, ambiente de staging ou serviço externo pode ser inventado para fechar uma pendência.

Documentos relacionados:
- Preparação para release: [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md)
- Plano de escalabilidade: [SCALABILITY_10K.md](SCALABILITY_10K.md)
- CI/CD e histórico de correções: [CI-CD.md](CI-CD.md)
- Integração do backend: [BACKEND_INTEGRATION.md](BACKEND_INTEGRATION.md)
- Requisitos de cadastro e segurança de entregadores: [DELIVERY_BACKEND_CHECKLIST.md](DELIVERY_BACKEND_CHECKLIST.md)
- Segurança de pagamentos e privacidade: [PAYMENT_SECURITY_LGPD.md](PAYMENT_SECURITY_LGPD.md)
- Testes k6: [backend/load-tests/README.md](../backend/load-tests/README.md)

## 1. Estado verificado do repositório

**Snapshot documental:** 3 de novembro de 2026.  
**Branch:** main.  
**Commit de código atual:** 19b9499a4a09accec4cda4e08f47ffbe3a1e8afa.  
**Backend CI:** [execução 41556043579](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41556043579) — sucesso no snapshot anterior; [PR #3, execução 41566847606](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41566847606) — quality, docker e loadtest-smoke aprovados. Validação pós-merge do commit `19b9499` em andamento no [run 41601244388](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41601244388).  
**Frontend checks:** [execução 41556043629](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41556043629) — sucesso no snapshot anterior; PR #3 também passou no [run 41566847636](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41566847636). CI pós-merge: [frontend 41601244295](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41601244295) — aguardando; [backend 41601244388](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41601244388) — aguardando.  
**Evidência recente:** o baseline de sessões autenticadas com 100 VUs passou no [run 41555221898](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41555221898); login+escrita e diagnóstico 1.000 VUs ainda aguardavam conclusão desse run no snapshot.

### 1.1. Evidências positivas

- [x] Frontend checks do commit de referência concluídos com sucesso.
- [x] Backend quality: instalação de dependências com npm ci.
- [x] Backend quality: geração do Prisma Client.
- [x] Backend quality: aplicação das migrations.
- [x] Backend quality: lint.
- [x] Backend quality: TypeScript.
- [x] Backend quality: testes unitários.
- [x] Backend quality: build NestJS.
- [x] Backend quality: seed demonstrativo.
- [x] Build da imagem Docker do backend concluído com sucesso.
- [x] Ambiente isolado de teste iniciado com PostgreSQL e API.
- [x] Health check confirmou API e banco disponíveis.
- [x] Smoke test autenticado passou.
- [x] Seed de carga para 10.000 clientes e respectivos endereços foi executado no ambiente descartável; as contas usam e-mails distintos e senha fictícia compartilhada apenas para teste.
- [x] O seeder cria 10.000 JWTs individuais com claims de cliente e grava o arquivo somente em `/tmp` no container efêmero; o workflow copia o arquivo para `/tmp` do runner para a medição de sessões pré-autenticadas.
- [x] O relatório k6 remove `setup_data` antes de persistir JSON, evitando armazenar tokens de acesso no artifact.
- [x] Teste de escrita com 25 VUs passou: 540 iterações, 1.749 requisições, 15,921 req/s, criação de pedido P95 ~28,3 ms, zero falhas HTTP e 100% dos checks.
- [x] Geração e exportação temporária de 10.000 JWTs de sessão distintos passou; os tokens não são persistidos nos relatórios k6.
- [x] O pipeline coletou relatório k6, amostras de recursos e estatísticas do PostgreSQL e removeu o ambiente temporário ao final.
- [x] Diagnóstico single-host de 1.000 sessões pré-autenticadas aprovado no [run 41561325855](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41561325855): 1.000 VUs máximos, 38.931 iterações, 119.797 requisições, P95 agregado de leitura ~148,0 ms, 0% de falhas HTTP e 100% de checks. O teste usou tokens pré-emitidos e perfil de leitura; não representa 1.000 logins simultâneos nem substitui staging/distribuído.
- [x] Rotação de refresh token implementada com compare-and-set atômico (`updateMany` condicionado a token não revogado e não expirado); PR #3 integrado em `main` no commit `19b9499`.
- [x] Teste unitário de concorrência comprova que, entre duas requisições simultâneas com o mesmo refresh token, somente uma consome o token e emite nova sessão.
- [x] Backend CI do PR #3 aprovado: quality (lint, TypeScript, testes unitários e build), Docker e loadtest-smoke; [run 41566847606](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41566847606). Frontend checks aprovados em [41566847636](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41566847636). Os workflows de validação pós-merge estão em andamento.

### 1.2. Falhas e limites medidos — não aprovados

- [ ] **Perfil de 100 VUs — resultados não repetíveis:** uma execução anterior registrou 2.205 iterações, 7.019 requisições, login P95 ~233 ms e leitura P95 ~18,7 ms; porém o log adicional `github-actions-100vus-reads` enviado em 2 de novembro de 2026 foi interrompido com 95 VUs ativos, login P95 5.204,7 ms (limite 5.000 ms), leitura P95 764,4 ms, 0% de falhas HTTP e 100% de checks. O perfil misturava login e leitura, portanto não comprova capacidade estável das sessões autenticadas.
- [x] **Baseline de 100 sessões autenticadas:** passou novamente no [run 41561325855](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41561325855), com 2.183 iterações, 6.853 requisições, leitura P95 ~4,41 ms, 0% de falhas HTTP e checks 100%. A medição é de sessões pré-autenticadas, separada do custo de bcrypt no login.
- [x] **Diagnóstico single-host de 1.000 sessões pré-autenticadas:** reexecutado e aprovado no [run 41561325855](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41561325855), com 38.931 iterações, 119.797 requisições, leitura P95 ~148,0 ms, 0% de falhas HTTP e checks 100%. A execução anterior do run 41555221898 havia registrado P95 ~474,95 ms e 1,8558% de falhas; a melhoria foi confirmada na nova rodada. Limite: diagnóstico single-host de leitura autenticada, não valida 1.000 logins simultâneos nem alta disponibilidade.
- [ ] **Diagnóstico single-host anterior com login por VU:** reprovado/interrompido em 283 VUs reais, taxa de falhas HTTP ~5,1%, login P95 ~10 s. Não comprova 1.000 ou 10.000 sessões sustentadas.
- [ ] **10.000 VUs simultâneos:** ainda não testados em infraestrutura distribuída independente.
- [ ] **Staging real:** não há endpoint ou credenciais de staging configurados neste repositório.
- [ ] **Alta disponibilidade:** múltiplas réplicas, failover e recuperação ainda não foram demonstrados.
- [ ] **Rate limiting distribuído:** o guard atual usa memória local do processo; precisa ser substituído ou complementado antes de operar com múltiplas réplicas.
- [ ] **Release comercial:** o frontend ainda contém fluxos demonstrativos e precisa de integração real, testes físicos e validação operacional.

**Conclusão atual:** o projeto possui verificações de qualidade e componentes de backend implementados, mas ainda não está aprovado para 10.000 usuários simultâneos nem para lançamento comercial. A divergência entre execuções de 100 VUs foi registrada; o CI agora separa sessões pré-autenticadas de login por senha para produzir medições comparáveis.

## 2. Definição de capacidade, tráfego e SLOs

### 2.1. Definir o perfil de uso

- [ ] Diferenciar 10.000 contas cadastradas, 10.000 sessões válidas e 10.000 usuários ativos simultaneamente.
- [ ] Definir a distribuição de clientes, restaurantes, funcionários e entregadores.
- [ ] Definir quantos usuários estarão navegando sem autenticação.
- [ ] Definir quantos usuários estarão autenticados.
- [ ] Definir quantos usuários estarão fazendo chamadas à API ao mesmo tempo.
- [ ] Definir a frequência média de requisições por usuário.
- [ ] Definir o pico esperado de requisições por segundo (RPS).
- [ ] Definir o pico de logins por segundo e por minuto.
- [ ] Definir o pico de criação de pedidos por segundo e por minuto.
- [ ] Definir o volume de consultas ao cardápio.
- [ ] Definir o volume de consultas de histórico e acompanhamento de pedidos.
- [ ] Definir a frequência de atualização de localização dos entregadores.
- [ ] Definir o volume de notificações por segundo.
- [ ] Definir o volume de webhooks por segundo.
- [ ] Definir o tamanho médio e máximo das respostas HTTP.
- [ ] Definir o volume de imagens e assets servidos por segundo.
- [ ] Definir crescimento mensal de usuários, pedidos, restaurantes e dados.
- [ ] Definir uma margem de capacidade para picos acima da previsão.

### 2.2. Estabelecer objetivos de serviço

Valores iniciais propostos; precisam ser confirmados pelo responsável pelo produto e pela infraestrutura:

- [ ] Meta de disponibilidade mensal de 99,9% ou superior.
- [ ] Meta de P95 de leitura comum de até 1 segundo.
- [ ] Meta de P99 de leitura comum de até 2 segundos.
- [ ] Meta de P95 de login de até 2 segundos.
- [ ] Meta de P95 de criação de pedido de até 2 segundos.
- [ ] Meta de erros HTTP inesperados inferior a 1%.
- [ ] Zero pedidos duplicados por repetição de requisição.
- [ ] Zero cobranças ou estornos duplicados.
- [ ] Zero estoque negativo por concorrência.
- [ ] Zero perda de dados já confirmados ao cliente.
- [ ] Definir RPO (perda máxima de dados aceitável).
- [ ] Definir RTO (tempo máximo de recuperação aceitável).
- [ ] Definir limites de consumo de CPU, memória, conexões e filas.
- [ ] Definir margem mínima de capacidade após cada teste aprovado.

### 2.3. Métricas e fórmulas

- [ ] Calcular RPS esperado: usuários simultâneos × requisições por usuário ÷ intervalo médio.
- [ ] Calcular requisições por minuto por rota.
- [ ] Calcular concorrência média e máxima por operação.
- [ ] Separar usuários conectados de usuários gerando tráfego.
- [ ] Separar taxa de chegada (arrival rate) de usuários virtuais concorrentes.
- [ ] Calcular capacidade de pico com margem de segurança.
- [ ] Definir a janela de medição e o período de aquecimento.
- [ ] Definir os thresholds antes dos testes; não relaxar thresholds apenas para transformar falhas em aprovação.

## 3. Ambientes e arquitetura de infraestrutura

### 3.1. Ambientes separados

- [ ] Manter desenvolvimento separado de staging e produção.
- [ ] Manter CI isolado.
- [ ] Criar staging real com topologia próxima da produção.
- [ ] Separar banco de staging do banco de produção.
- [ ] Separar Redis de staging do Redis de produção.
- [ ] Separar filas e armazenamento de arquivos por ambiente.
- [ ] Utilizar somente dados fictícios ou anonimizados em testes.
- [ ] Proibir testes de carga em produção.
- [ ] Proibir uso do notebook de desenvolvimento como gerador de 10.000 VUs.
- [ ] Definir política de limpeza de ambientes temporários e dados descartáveis.

### 3.2. Entrada de tráfego e rede

- [ ] Registrar domínio oficial da API.
- [ ] Configurar DNS e TTL apropriados.
- [ ] Configurar HTTPS obrigatório.
- [ ] Configurar TLS e renovação automática dos certificados.
- [ ] Configurar load balancer.
- [ ] Configurar health checks ativos no balanceador.
- [ ] Remover instâncias não saudáveis do pool automaticamente.
- [ ] Configurar timeout de conexão.
- [ ] Configurar timeout de resposta.
- [ ] Configurar limites de conexões por cliente e por serviço.
- [ ] Configurar limite de tamanho de requisição.
- [ ] Configurar proteção de tráfego volumétrico com o provedor escolhido.
- [ ] Avaliar WAF.
- [ ] Avaliar CDN para imagens, assets e conteúdo público.
- [ ] Configurar cabeçalhos de segurança.
- [ ] Configurar CORS com origens explicitamente permitidas.
- [ ] Configurar proxies confiáveis de forma restrita.
- [ ] Testar falsificação de X-Forwarded-For.
- [ ] Garantir que bancos, Redis e serviços internos não estejam expostos publicamente.
- [ ] Documentar portas e fluxos de rede permitidos.

### 3.3. Backend escalável

- [ ] Preparar deploy em containers versionados.
- [ ] Executar pelo menos duas réplicas da API no staging.
- [ ] Garantir ausência de sessão dependente de memória local.
- [ ] Garantir que todas as réplicas compartilhem estado persistente e serviços externos.
- [ ] Configurar distribuição de tráfego entre réplicas.
- [ ] Configurar autoscaling horizontal.
- [ ] Definir réplicas mínimas e máximas.
- [ ] Definir gatilhos de escala por CPU, memória, RPS, latência ou fila.
- [ ] Definir cooldown para evitar oscilação do autoscaler.
- [ ] Configurar encerramento gracioso.
- [ ] Configurar tempo de drenagem de conexões.
- [ ] Testar queda de uma réplica sob carga.
- [ ] Testar reinício de réplica durante login.
- [ ] Testar reinício de réplica durante criação de pedido.
- [ ] Testar deploy sem desconectar sessões válidas.
- [ ] Garantir que timers e tarefas recorrentes não sejam executados indevidamente por todas as réplicas ao mesmo tempo.

### 3.4. Dimensionamento inicial

- [ ] Escolher provedor e região próximos da maior parte dos usuários.
- [ ] Definir CPU e memória iniciais para cada réplica.
- [ ] Definir limites e reservas de CPU.
- [ ] Definir limites e reservas de memória.
- [ ] Definir política de escalabilidade.
- [ ] Medir custo por 1.000 sessões e por 1.000 pedidos.
- [ ] Validar capacidade de rede e conexões simultâneas do provedor.
- [ ] Validar limites do load balancer.
- [ ] Validar limites de sockets e descritores de arquivo.
- [ ] Validar limites de execução e concorrência do runtime.
- [ ] Documentar configuração final por ambiente.

## 4. Backend NestJS e API

### 4.1. Inicialização e ciclo de vida

- [x] Bootstrap NestJS e inicialização do Prisma presentes no código.
- [x] API isolada e PostgreSQL foram iniciados no workflow k6.
- [x] Health check da API e do banco passou nessa execução.
- [ ] Implementar readiness e liveness com semânticas separadas.
- [ ] Garantir readiness somente quando dependências essenciais estiverem prontas.
- [ ] Configurar encerramento gracioso e aguardar requisições em andamento.
- [ ] Garantir que workers, timers e schedulers tenham coordenação distribuída.
- [ ] Configurar limites de payload e upload.
- [ ] Configurar timeouts por rota.
- [ ] Configurar limites de concorrência por operação.
- [ ] Monitorar event loop lag.
- [ ] Monitorar heap, garbage collection e memória RSS.
- [ ] Monitorar conexões HTTP, sockets e requisições em andamento.
- [ ] Testar recuperação após perda temporária do banco.
- [ ] Testar recuperação após perda temporária de Redis e filas.
- [ ] Testar comportamento com integração externa lenta.

### 4.2. Auditoria de rotas

- [ ] Inventariar todas as rotas públicas, autenticadas e administrativas.
- [ ] Documentar método, autorização, limite de tráfego e timeout de cada rota.
- [ ] Medir P50, P95 e P99 de cada rota.
- [ ] Medir RPS por rota.
- [ ] Medir consultas SQL por requisição.
- [ ] Identificar consultas N+1.
- [ ] Identificar consultas duplicadas.
- [ ] Identificar serialização e payloads excessivos.
- [ ] Implementar paginação em todas as listas grandes.
- [ ] Definir limites máximos de pageSize.
- [ ] Validar filtros e ordenações permitidas.
- [ ] Definir timeouts adequados para leitura e escrita.
- [ ] Testar retornos 400, 401, 403, 404, 409, 429, 500 e 503.
- [ ] Testar rotas com parâmetros inválidos.
- [ ] Testar rotas com registros inexistentes.
- [ ] Testar isolamento entre clientes, restaurantes e entregadores.

### 4.3. Rotas e fluxos críticos

- [ ] Login, refresh e logout.
- [ ] Cadastro de cliente.
- [ ] Perfil e endereços do cliente.
- [ ] Listagem e detalhe de restaurantes.
- [ ] Cardápio, categorias e produtos.
- [ ] Cadastro e atualização de produtos.
- [ ] Consulta de pedidos.
- [ ] Criação de pedidos.
- [ ] Aceite, rejeição e cancelamento.
- [ ] Atualização do estado de preparação.
- [ ] Criação e atualização de entregas.
- [ ] Consulta de entregas disponíveis.
- [ ] Operações financeiras.
- [ ] Criação de intents de pagamento.
- [ ] Estornos.
- [ ] Recepção e reprocessamento de webhooks.
- [ ] Repasses.
- [ ] Conciliação financeira.
- [ ] Rotas administrativas.
- [ ] Health e readiness.

## 5. Autenticação, sessão e capacidade de entrada

### 5.1. Fluxos por perfil

- [x] AuthService com login, JWT e bcrypt está presente no backend.
- [x] O login com tipo explícito consulta o repositório correspondente.
- [x] Smoke test autenticou cliente, restaurante e entregador no ambiente isolado.
- [ ] Integrar login real no frontend; a interface ainda mantém fluxos demonstrativos.
- [ ] Implementar recuperação de conta e redefinição de senha.
- [ ] Testar login válido e senha incorreta.
- [ ] Testar e-mail inexistente.
- [ ] Testar e-mail com maiúsculas, minúsculas e espaços.
- [ ] Testar contas suspensas e desativadas.
- [ ] Testar login de funcionário de restaurante.
- [ ] Testar permissões de proprietário, gerente e funcionário.
- [ ] Testar entregador suspenso.
- [ ] Testar cliente, restaurante e entregador sem permissão cruzada.
- [ ] Testar login de várias contas no mesmo IP.
- [ ] Testar clientes legítimos que compartilham IP em redes móveis.

### 5.2. Medição e otimização do login

- [ ] Instrumentar consulta de usuário separadamente.
- [ ] Instrumentar comparação bcrypt separadamente.
- [ ] Instrumentar assinatura do JWT.
- [ ] Instrumentar gravação do refresh token.
- [ ] Medir concorrência de bcrypt.
- [ ] Medir CPU durante rajadas de login.
- [ ] Medir event loop lag durante autenticação.
- [ ] Avaliar worker threads ou implementação nativa de hashing quando necessário.
- [ ] Avaliar limite de concorrência de hashing.
- [ ] Não reduzir rounds de bcrypt sem avaliação formal de segurança.
- [ ] Reexecutar baseline de 100 logins concorrentes.
- [ ] Reexecutar 500 logins concorrentes.
- [ ] Reexecutar 1.000 logins concorrentes.
- [ ] Reexecutar 2.500 logins concorrentes.
- [ ] Reexecutar 5.000 logins concorrentes.
- [ ] Reexecutar 10.000 logins concorrentes em geradores distribuídos.
- [ ] Aprovar P95 e P99 definidos para login.

### 5.3. Sessões e tokens

- [x] Hash de refresh token e mecanismo de refresh estão presentes no backend.
- [x] Tornar a rotação de refresh token atômica por compare-and-set no banco; integrado em `main` no commit `19b9499`.
- [x] Impedir uso simultâneo de refresh token já consumido; segunda requisição recebe `AUTH_REFRESH_INVALID`.
- [x] Teste unitário concorrente: exatamente uma das duas requisições simultâneas é aceita; coberto pelo CI aprovado do PR #3.
- [ ] Testar revogação.
- [ ] Testar logout.
- [ ] Testar expiração.
- [ ] Testar sessões em múltiplos dispositivos.
- [ ] Testar troca de senha e revogação correspondente.
- [ ] Testar usuário suspenso com sessão previamente emitida.
- [ ] Definir política de duração de access token.
- [ ] Definir política de duração de refresh token.
- [ ] Definir estratégia de rotação do segredo JWT.
- [ ] Não registrar tokens em logs.
- [ ] Integrar armazenamento seguro de tokens no aplicativo.
- [ ] Testar reconexão após perda de internet.
- [ ] Testar retomada de sessão após encerramento do aplicativo.

### 5.4. Recuperação e proteção contra abuso

- [ ] Criar token de recuperação aleatório, temporário e de uso único.
- [ ] Persistir somente hash do token de recuperação.
- [ ] Evitar enumeração de e-mail.
- [ ] Limitar tentativas de login.
- [ ] Limitar solicitações de recuperação.
- [ ] Implementar espera progressiva quando apropriado.
- [ ] Definir política de desbloqueio.
- [ ] Criar alertas de tentativas suspeitas.
- [ ] Testar brute force controlado em ambiente autorizado.
- [ ] Garantir que indisponibilidade de e-mail não derrube login normal.
- [ ] Garantir mensagens de erro seguras e compreensíveis.

## 6. Rate limiting e proteção de recursos

- [x] Existe guard de rate limit por IP/rota no backend.
- [x] O teste isolado mantém o limite padrão; não desativa a proteção para melhorar métricas.
- [ ] Substituir o armazenamento em memória por solução distribuída (Redis ou equivalente).
- [ ] Compartilhar contadores entre todas as réplicas.
- [ ] Garantir incremento atômico e expiração de contadores.
- [ ] Definir limites por IP, conta, rota e tipo de operação.
- [ ] Definir limite específico para login.
- [ ] Definir limite específico para recuperação de senha.
- [ ] Definir limite específico para cadastro.
- [ ] Definir limite específico para criação de pedidos.
- [ ] Definir limite específico para webhooks com autenticação do provedor.
- [ ] Tratar Retry-After adequadamente.
- [ ] Diferenciar abuso, limite de negócio e saturação da infraestrutura.
- [ ] Testar falsificação de X-Forwarded-For.
- [ ] Confiar somente nos proxies efetivamente controlados.
- [ ] Testar IP compartilhado por usuários legítimos.
- [ ] Testar alta cardinalidade de IPs e rotas.
- [ ] Testar saturação de memória do rate limiter.
- [ ] Testar indisponibilidade do Redis e definir fallback seguro.
- [ ] Garantir que um único cliente não consiga bloquear todos os demais.

## 7. PostgreSQL, Prisma e integridade

### 7.1. Pool e conexões

- [x] Prisma Client e migrations passam no CI.
- [x] O Compose de carga usa pool explícito de 30 conexões no ambiente descartável.
- [ ] Calcular conexões por réplica.
- [ ] Calcular conexões para o máximo de réplicas.
- [ ] Reservar conexões para administração, migrations, workers e monitoramento.
- [ ] Definir max_connections compatível com a memória do banco.
- [ ] Avaliar PgBouncer.
- [ ] Definir pool_timeout.
- [ ] Definir connection_limit por serviço.
- [ ] Medir fila de aquisição do pool.
- [ ] Monitorar erros P2024 do Prisma.
- [ ] Testar pool próximo da saturação.
- [ ] Testar recuperação após perda de conexão.
- [ ] Evitar abrir conexão por requisição ou criar múltiplos PrismaClient indevidos.
- [ ] Documentar o orçamento total de conexões.

### 7.2. Índices e consultas

- [x] Índices compostos de endereços, pedidos e entregas existem no schema/migration atual.
- [ ] Auditar índices de clientes.
- [ ] Auditar índices de restaurantes.
- [ ] Auditar índices de produtos.
- [ ] Auditar índices de pedidos.
- [ ] Auditar índices de pagamentos.
- [ ] Auditar índices de entregas.
- [ ] Auditar índices de transações financeiras.
- [ ] Auditar índices de refresh tokens.
- [ ] Executar EXPLAIN ANALYZE nas consultas de maior volume.
- [ ] Identificar full table scans.
- [ ] Identificar sort e join caros.
- [ ] Revisar índices compostos com base nos filtros reais.
- [ ] Avaliar índices parciais.
- [ ] Medir custo dos índices em operações de escrita.
- [ ] Revisar autovacuum e estatísticas.
- [ ] Testar consultas com milhões de registros sintéticos antes de definir produção.

### 7.3. Integridade, recuperação e HA

- [ ] Validar unicidade de e-mails e documentos aplicáveis.
- [ ] Validar integridade referencial.
- [ ] Validar relações cliente-pedido-restaurante-entrega-pagamento.
- [ ] Validar consistência dos valores financeiros.
- [ ] Garantir estoque não negativo.
- [ ] Garantir idempotência em operações críticas.
- [ ] Testar rollback de transações.
- [ ] Configurar backup automático.
- [ ] Configurar backup fora da região ou conta principal.
- [ ] Configurar criptografia dos backups.
- [ ] Configurar PITR ou mecanismo equivalente.
- [ ] Criar réplica de standby quando exigido pela meta de disponibilidade.
- [ ] Definir failover.
- [ ] Testar perda do banco primário.
- [ ] Testar recuperação e reconexão das APIs.
- [ ] Testar restauração de backup completo.
- [ ] Medir RPO e RTO reais.
- [ ] Monitorar WAL, disco, IOPS, locks e transações longas.
- [ ] Testar crescimento e retenção dos dados.

## 8. Redis, cache e mensageria

### 8.1. Redis e cache

- [ ] Implantar Redis em rede privada.
- [ ] Habilitar autenticação e controles de acesso.
- [ ] Definir política de memória e eviction.
- [ ] Definir persistência conforme os dados armazenados.
- [ ] Definir TTL por tipo de cache.
- [ ] Avaliar cache de restaurantes.
- [ ] Avaliar cache de cardápios.
- [ ] Avaliar cache de imagens e metadados.
- [ ] Implementar invalidação após alteração de catálogo.
- [ ] Garantir que preço e estoque sejam sempre validados no servidor.
- [ ] Não usar cache como fonte definitiva de pedido ou pagamento.
- [ ] Monitorar hit ratio, memória e latência.
- [ ] Testar perda do Redis.
- [ ] Testar failover e recuperação.

### 8.2. Filas e workers

- [ ] Escolher tecnologia de fila.
- [ ] Separar processamento síncrono de tarefas assíncronas.
- [ ] Criar fila de notificações.
- [ ] Criar fila de e-mails.
- [ ] Criar fila de webhooks/reprocessamento quando adequado.
- [ ] Criar fila de conciliação.
- [ ] Criar fila de expiração de pedidos.
- [ ] Criar fila de eventos de entrega.
- [ ] Implementar retries com backoff e jitter.
- [ ] Implementar dead-letter queue.
- [ ] Implementar deduplicação.
- [ ] Persistir eventos antes de confirmar recebimento quando necessário.
- [ ] Definir limite de concorrência por worker.
- [ ] Monitorar tamanho e idade das filas.
- [ ] Testar worker indisponível.
- [ ] Testar acúmulo de mensagens.
- [ ] Testar reprocessamento após falha.
- [ ] Impedir que falha de notificações impeça a criação de pedidos.

## 9. Restaurantes, cardápio, estoque, pedidos e entregas

### 9.1. Catálogo e restaurantes

- [ ] Validar restaurante ativo/inativo.
- [ ] Validar isolamento por restaurante.
- [ ] Validar paginação e filtros.
- [ ] Validar cardápio com muitos produtos.
- [ ] Validar categorias e ordenação.
- [ ] Validar disponibilidade e preço no servidor.
- [ ] Validar produtos removidos ou desativados.
- [ ] Testar alteração de catálogo durante pico de leitura.
- [ ] Garantir cache sem servir preço ou disponibilidade desatualizados.
- [ ] Garantir limites de upload de imagens e arquivos.

### 9.2. Criação e concorrência de pedidos

- [x] Backend recalcula valores do pedido e valida vínculo entre cliente, endereço, restaurante e produto no código.
- [x] Estoque com atualização condicional e transação está implementado no serviço de pedidos.
- [x] Teste k6 de escrita com 25 VUs passou na execução 41506231664.
- [ ] Testar pedido com endereço de outro cliente.
- [ ] Testar restaurante inexistente ou suspenso.
- [ ] Testar produto de outro restaurante.
- [ ] Testar produto indisponível.
- [ ] Testar quantidade inválida.
- [ ] Testar estoque insuficiente.
- [ ] Testar valores e taxas inválidos.
- [ ] Testar repetição com a mesma Idempotency-Key e mesmo corpo.
- [ ] Testar mesma chave com corpo diferente.
- [ ] Testar requisição em andamento.
- [ ] Testar timeout depois da gravação do pedido.
- [ ] Testar queda da API durante a transação.
- [ ] Testar queda do banco durante a transação.
- [ ] Fazer múltiplos clientes disputarem a última unidade.
- [ ] Garantir uma única venda da última unidade.
- [ ] Garantir estoque nunca negativo.
- [ ] Garantir restauração única no cancelamento.
- [ ] Garantir que duas ações simultâneas não processem o mesmo pedido duas vezes.
- [ ] Verificar consistência após rollback.
- [ ] Testar 25, 50, 100 e mais clientes criando pedidos ao mesmo tempo.

### 9.3. Estados e cancelamentos

- [x] Máquina de estados e testes unitários de transição existem.
- [ ] Testar todas as transições válidas em integração.
- [ ] Rejeitar transições inválidas.
- [ ] Testar aceite simultâneo.
- [ ] Testar aceite de pedido expirado.
- [ ] Testar cancelamento duplicado.
- [ ] Testar rejeição do restaurante.
- [ ] Testar cancelamento pelo cliente.
- [ ] Testar cancelamento após coleta.
- [ ] Garantir devolução de estoque sem duplicidade.
- [ ] Garantir estorno financeiro quando aplicável.
- [ ] Garantir trilha de auditoria dos eventos.
- [ ] Garantir que estados exibidos no app correspondam ao estado do backend.

### 9.4. Entregas e localização

- [x] Módulo de entregas e operações básicas de estado constam no backend.
- [ ] Testar oferta para múltiplos entregadores.
- [ ] Testar aceite concorrente da mesma oferta.
- [ ] Garantir somente um entregador responsável.
- [ ] Testar recusa e expiração de oferta.
- [ ] Testar coleta, trânsito e entrega.
- [ ] Testar perda e retorno de conexão.
- [ ] Definir frequência de atualização de GPS.
- [ ] Limitar volume de atualização por entregador.
- [ ] Implementar eventos em tempo real por mecanismo apropriado.
- [ ] Validar ordem e duplicidade de eventos.
- [ ] Restringir acesso à localização.
- [ ] Definir retenção de geolocalização.
- [ ] Testar rede instável do entregador.
- [ ] Não banir automaticamente com base em GPS impreciso.
- [ ] Testar 1.000 entregadores enviando atualizações em cenário apropriado.

## 10. Pagamentos, webhooks, ledger e repasses

### 10.1. Gateway e checkout

- [x] Adapter MOCK para testes está presente no backend.
- [ ] Finalizar e validar o provedor real escolhido em homologação.
- [ ] Configurar credenciais em secret manager.
- [ ] Validar subcontas e onboarding.
- [ ] Validar criação de cobrança.
- [ ] Validar Pix.
- [ ] Validar cartão e tokenização pelo provedor.
- [ ] Validar autenticação reforçada do emissor quando aplicável.
- [ ] Validar confirmação exclusivamente pelo servidor.
- [ ] Validar pagamento pendente.
- [ ] Validar pagamento aprovado.
- [ ] Validar falha.
- [ ] Validar cancelamento.
- [ ] Validar estorno total e parcial.
- [ ] Validar chargeback.
- [ ] Testar timeout do gateway.
- [ ] Testar indisponibilidade prolongada.
- [ ] Implementar circuit breaker.
- [ ] Implementar retry idempotente.
- [ ] Não processar cartão ou CVV em logs.

### 10.2. Webhooks

- [x] Persistência e deduplicação por evento constam na implementação documentada do backend.
- [ ] Verificar assinatura/token de origem de cada provedor.
- [ ] Rejeitar webhook inválido.
- [ ] Tratar evento duplicado.
- [ ] Tratar evento atrasado.
- [ ] Tratar evento fora de ordem.
- [ ] Persistir evento antes de reconhecer recebimento.
- [ ] Implementar retry e reprocessamento.
- [ ] Criar dead-letter queue quando aplicável.
- [ ] Alertar webhook não processado.
- [ ] Conciliar estado local com estado do provedor.
- [ ] Testar pico de webhooks.
- [ ] Testar indisponibilidade do endpoint de webhook.

### 10.3. Ledger e repasses

- [x] Ledger de partida dobrada e validação de equilíbrio estão implementados no backend.
- [ ] Testar débitos e créditos para todos os cenários.
- [ ] Garantir imutabilidade dos lançamentos.
- [ ] Usar lançamentos compensatórios para correções.
- [ ] Testar split de valores.
- [ ] Testar comissão da plataforma.
- [ ] Testar remuneração do entregador.
- [ ] Testar valor do restaurante.
- [ ] Testar taxa de entrega paga pelo cliente ou restaurante.
- [ ] Testar payout.
- [ ] Testar confirmação do payout por webhook.
- [ ] Testar estorno e chargeback.
- [ ] Testar operações simultâneas.
- [ ] Conciliar ledger com extrato do provedor.
- [ ] Garantir zero duplicidade financeira.

## 11. Segurança, privacidade e conformidade

### 11.1. Autorização e isolamento multi-tenant

- [x] Backend utiliza escopo do usuário em rotas de pedidos e possui testes específicos de acesso a pedidos.
- [ ] Fazer inventário de autorização de todas as rotas.
- [ ] Testar IDOR/BOLA em todos os recursos.
- [ ] Testar alteração de IDs.
- [ ] Testar acesso entre clientes.
- [ ] Testar acesso entre restaurantes.
- [ ] Testar acesso entre entregadores.
- [ ] Testar acesso administrativo.
- [ ] Testar escalada de privilégio.
- [ ] Testar mass assignment.
- [ ] Impedir que o frontend seja a única barreira de autorização.
- [ ] Derivar tenant e identidade do token no servidor.
- [ ] Garantir que logs e respostas não revelem dados de outro tenant.

### 11.2. API e rede

- [x] Validação rígida de DTOs e headers de segurança estão previstos na configuração do backend.
- [ ] Revisar todos os DTOs e validadores.
- [ ] Rejeitar propriedades inesperadas.
- [ ] Limitar tamanho de body e upload.
- [ ] Testar SQL injection.
- [ ] Testar SSRF.
- [ ] Testar XSS em conteúdo exibido.
- [ ] Testar CSRF quando houver autenticação por cookie.
- [ ] Testar abuso de endpoints de alto custo.
- [ ] Testar brute force.
- [ ] Testar enumeração de usuários.
- [ ] Revisar CORS.
- [ ] Revisar CSP nas superfícies web aplicáveis.
- [ ] Revisar HSTS e demais headers.
- [ ] Forçar HTTPS.
- [ ] Proteger rotas administrativas.
- [ ] Revisar limites de upload e armazenamento de arquivos.
- [ ] Fazer DAST em staging autorizado.

### 11.3. Segredos, dependências e supply chain

- [ ] Armazenar segredos fora do código e dos artefatos públicos.
- [ ] Fazer rotação dos segredos expostos ou vencidos.
- [ ] Configurar secret scanning.
- [ ] Configurar SAST.
- [ ] Configurar SCA.
- [ ] Gerar SBOM.
- [ ] Fazer scan de imagem Docker.
- [ ] Fazer scan de IaC.
- [ ] Corrigir vulnerabilidades críticas.
- [ ] Corrigir vulnerabilidades altas.
- [ ] Avaliar vulnerabilidades moderadas.
- [ ] Revisar dependências transitivas do Expo SDK 54.
- [ ] Resolver as 30 vulnerabilidades transitivas registradas no relatório de CI/CD.
- [ ] Remover continue-on-error da auditoria de dependências quando as vulnerabilidades bloqueadoras forem resolvidas.
- [ ] Fixar versões de dependências críticas.
- [ ] Revisar permissões dos workflows.
- [ ] Definir política de atualização de dependências.

### 11.4. LGPD e dados pessoais

- [ ] Inventariar dados pessoais tratados.
- [ ] Documentar finalidade e base legal.
- [ ] Minimizar os dados coletados.
- [ ] Definir retenção por categoria.
- [ ] Definir exclusão e anonimização.
- [ ] Proteger endereços e geolocalização.
- [ ] Proteger CPF/CNPJ e documentos.
- [ ] Não registrar senha, token, documento ou dados de pagamento em logs.
- [ ] Definir controles de acesso interno.
- [ ] Definir fluxo de direitos dos titulares.
- [ ] Publicar política de privacidade.
- [ ] Publicar termos de uso.
- [ ] Definir canal de suporte e privacidade.
- [ ] Definir plano de resposta a incidente de dados.
- [ ] Revisar biometria e localização com assessoria apropriada.
- [ ] Revisar obrigações das lojas Android/iOS.

## 12. Frontend, aplicativo e experiência de acesso

### 12.1. Integração real

- [ ] Substituir dados mockados dos fluxos principais.
- [ ] Integrar API de staging via HTTPS.
- [ ] Integrar autenticação real.
- [ ] Integrar perfil e endereços.
- [ ] Integrar catálogo e cardápio.
- [ ] Integrar carrinho com cotação do servidor.
- [ ] Integrar criação de pedidos.
- [ ] Integrar histórico de pedidos.
- [ ] Integrar acompanhamento.
- [ ] Integrar pagamento.
- [ ] Integrar notificações.
- [ ] Integrar recuperação de conta.
- [ ] Não incluir segredos em variáveis EXPO_PUBLIC_*.
- [ ] Tratar loading, erro, retry e offline.
- [ ] Implementar cancelamento de requisições quando tela for desmontada.
- [ ] Evitar chamadas duplicadas.
- [ ] Evitar ciclos infinitos de refresh e navegação.

### 12.2. Fluxos de sessão no app

- [ ] Testar login de cliente.
- [ ] Testar login de restaurante.
- [ ] Testar login de entregador.
- [ ] Testar cadastro.
- [ ] Testar recuperação.
- [ ] Testar refresh.
- [ ] Testar logout.
- [ ] Testar sessão expirada.
- [ ] Testar perda de internet.
- [ ] Testar retomada da sessão.
- [ ] Testar respostas 401, 403, 429, 500 e 503.
- [ ] Testar dois dispositivos na mesma conta.
- [ ] Garantir armazenamento seguro de tokens.
- [ ] Exibir mensagens compreensíveis.
- [ ] Evitar telas presas em carregamento.

### 12.3. Desempenho e dispositivos

- [ ] Reduzir bundle e assets desnecessários.
- [ ] Otimizar imagens e cache.
- [ ] Implementar lazy loading quando adequado.
- [ ] Paginar listas grandes.
- [ ] Evitar renderização e chamadas redundantes.
- [ ] Testar Android físico.
- [ ] Testar iPhone físico.
- [ ] Testar dispositivos modestos.
- [ ] Testar telas pequenas e áreas seguras.
- [ ] Testar teclado e formulários.
- [ ] Testar conexão lenta e instável.
- [ ] Testar modo offline.
- [ ] Testar acessibilidade e leitor de tela.
- [ ] Testar notificações push e renovação de token do dispositivo.
- [ ] Testar notificações duplicadas e atrasadas.

## 13. Observabilidade, métricas e alertas

### 13.1. Infraestrutura e aplicações

- [ ] Monitorar CPU por réplica.
- [ ] Monitorar memória RSS e heap.
- [ ] Monitorar event loop lag.
- [ ] Monitorar garbage collection.
- [ ] Monitorar conexões HTTP.
- [ ] Monitorar reinicializações.
- [ ] Monitorar containers e réplicas.
- [ ] Monitorar rede e disco.
- [ ] Monitorar conexões do PostgreSQL.
- [ ] Monitorar fila de aquisição de pool.
- [ ] Monitorar locks e deadlocks.
- [ ] Monitorar Redis, filas e workers.
- [ ] Monitorar erros por rota.
- [ ] Monitorar RPS.
- [ ] Monitorar P50, P95 e P99.
- [ ] Monitorar logins por minuto.
- [ ] Monitorar pedidos por minuto.
- [ ] Monitorar falhas de pagamento.
- [ ] Monitorar webhooks pendentes.
- [ ] Monitorar backlog de filas.

### 13.2. Logs e rastreamento

- [x] Backend registra eventos estruturados com requestId sem registrar body sensível, conforme implementação documentada.
- [ ] Padronizar correlation ID entre API, fila e integrações.
- [ ] Adotar tracing distribuído.
- [ ] Instrumentar Prisma e chamadas externas.
- [ ] Mascarar dados pessoais.
- [ ] Mascarar tokens.
- [ ] Definir retenção de logs.
- [ ] Centralizar busca e correlação.
- [ ] Criar trilha de auditoria para operações críticas.
- [ ] Criar dashboards operacionais e de negócio.

### 13.3. Alertas

- [ ] API fora do ar.
- [ ] Health/readiness falhando.
- [ ] Latência de login acima do SLO.
- [ ] Taxa de login recusado anormal.
- [ ] Crescimento de 5xx.
- [ ] Crescimento de 429.
- [ ] Pool do Prisma saturado.
- [ ] PostgreSQL próximo do limite.
- [ ] Redis indisponível.
- [ ] Fila crescendo.
- [ ] Webhook sem processamento.
- [ ] Pagamento sem conciliação.
- [ ] CPU ou memória acima do limite.
- [ ] Disco próximo de esgotar.
- [ ] Backup falhou.
- [ ] Deploy falhou.
- [ ] Aumento anormal de tráfego.
- [ ] Criar canal e escalonamento de alertas.

## 14. CI/CD e deploy seguro

### 14.1. Pipeline automatizado

- [x] Frontend checks passou no commit 67f17bd.
- [x] Backend quality passou no commit 67f17bd.
- [x] Docker build passou no commit 67f17bd.
- [x] Migrations e seed executados no job de qualidade.
- [x] Testes unitários executados no job de qualidade.
- [x] Smoke test k6 executado com sucesso no ambiente isolado.
- [ ] Integrar suíte E2E abrangente.
- [ ] Integrar testes de autorização e tenant isolation.
- [ ] Integrar SAST, SCA e secret scanning.
- [ ] Integrar scan de imagem e SBOM.
- [ ] Publicar cobertura e relatórios.
- [ ] Bloquear deploy com falhas críticas.
- [ ] Separar workflows de CI, staging e produção.
- [ ] Proteger branches e exigir checks relevantes.

### 14.2. Deploy e rollback

- [ ] Criar deploy automatizado de staging.
- [ ] Criar deploy controlado de produção.
- [ ] Versionar imagens e releases.
- [ ] Usar secrets específicos por ambiente.
- [ ] Executar migrations compatíveis com versões antigas e novas quando necessário.
- [ ] Adotar expand-contract para alterações destrutivas.
- [ ] Executar smoke test pós-deploy.
- [ ] Executar health check pós-deploy.
- [ ] Implementar rollback de aplicação.
- [ ] Documentar recuperação de migration.
- [ ] Testar rollback com sessões ativas.
- [ ] Testar deploy durante pedidos em andamento.
- [ ] Testar deploy com pagamentos e webhooks pendentes.
- [ ] Manter aprovação explícita para produção.

## 15. Plano de testes de carga

### 15.1. Dados de teste

- [x] Seed de até 10.000 clientes fictícios com e-mails distintos.
- [x] Seed de endereços principais para os clientes de carga.
- [x] Senha de teste compartilhada apenas no banco descartável.
- [x] Compose isolado publica API apenas em loopback e usa provider MOCK.
- [ ] Validar contagem e relações antes de cada execução.
- [ ] Preparar restaurantes e catálogo em volume representativo.
- [ ] Preparar estoque em vários níveis.
- [ ] Preparar histórico de pedidos.
- [ ] Preparar entregadores e cenários de ofertas.
- [ ] Preparar eventos de pagamento simulados.
- [ ] Usar identificador único por execução.
- [ ] Limpar somente dados descartáveis.

### 15.2. Smoke e testes funcionais

- [x] Health check API e banco.
- [x] Autenticação básica de cliente, restaurante e entregador.
- [x] Testes básicos de perfil e rotas de navegação no smoke.
- [x] Smoke de criação de pedido e replay idempotente.
- [ ] Ampliar cenários de erro de autenticação.
- [ ] Ampliar cenários de autorização.
- [ ] Ampliar cenários de endereço e catálogo.
- [ ] Ampliar cenários de estoque.
- [ ] Ampliar cenários de cancelamento.
- [ ] Ampliar cenários de pagamento.
- [ ] Ampliar cenários de entrega.
- [ ] Validar integridade do banco após cada execução.

### 15.3. Rampa progressiva

Executar na sequência abaixo em ambiente aprovado e separado. Não avançar para a próxima etapa se o SLO ou a integridade falhar.

- [x] 25 VUs — login por senha e escrita concorrente de pedidos passaram no [run 41561325855](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41561325855): 559 iterações, 1.806 requisições, 0% falhas HTTP e checks 100%.
- [ ] 50 VUs — baseline intermediário.
- [x] 100 VUs — baseline de leitura com sessões pré-autenticadas aprovado no [run 41561325855](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41561325855): 2.183 iterações, 6.853 requisições, leitura P95 ~4,41 ms, 0% falhas HTTP e checks 100%. Login por senha é medido separadamente no cenário de 25 VUs.
- [ ] 250 VUs.
- [ ] 500 VUs.
- [x] 1.000 VUs — diagnóstico single-host de sessões pré-autenticadas aprovado no [run 41561325855](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41561325855): 38.931 iterações, 119.797 requisições, P95 de leitura ~148,0 ms, 0% de falhas HTTP e checks 100%. Não equivale ao teste distribuído de produção.
- [ ] 2.500 VUs.
- [ ] 5.000 VUs.
- [ ] 7.500 VUs.
- [ ] 10.000 VUs distribuídos.

Para cada etapa:
- [ ] Health check aprovado.
- [ ] Seed conferido.
- [ ] Pré-autenticação validada.
- [ ] Aquecimento.
- [ ] Rampa de subida.
- [ ] Sustentação.
- [ ] Rampa de descida.
- [ ] P50, P95 e P99.
- [ ] RPS e total de requisições.
- [ ] Falhas HTTP por código e endpoint.
- [ ] Checks funcionais.
- [ ] CPU, memória e event loop.
- [ ] Conexões, pool, locks e I/O do banco.
- [ ] Redis e filas.
- [ ] Pedidos, estoque e ledger íntegros.
- [ ] Relatório e decisão explícita de aprovação/reprovação.

### 15.4. Testes de cenários distintos

- [ ] Teste de leitura somente.
- [ ] Teste de login em rajada.
- [ ] Teste de navegação autenticada.
- [ ] Teste de criação concorrente de pedido.
- [ ] Teste de disputa pelo último item em estoque.
- [ ] Teste de atualização de entrega.
- [ ] Teste de webhooks.
- [ ] Teste de notificações.
- [ ] Teste de taxa de chegada constante (RPS).
- [ ] Teste de pico repentino.
- [ ] Teste de stress além do pico previsto em ambiente autorizado.
- [ ] Teste de endurance de 30 minutos.
- [ ] Teste de endurance de 1 hora.
- [ ] Teste de endurance de 2 horas.
- [ ] Teste de endurance de 6 horas.
- [ ] Teste de endurance de 12 horas antes de ampliar o lançamento.
- [ ] Teste de recuperação após reduzir a carga.
- [ ] Teste de vazamento de memória e crescimento de filas.

## 16. Geradores distribuídos para 10.000 VUs

- [ ] Criar staging com API e PostgreSQL independentes dos geradores.
- [ ] Dimensionar geradores com base em ensaios menores.
- [ ] Confirmar CPU, memória, rede e sockets disponíveis nos geradores.
- [ ] Confirmar que o gerador não é o gargalo.
- [ ] Sincronizar relógios e horários de início.
- [ ] Fixar a mesma versão do script k6 em todas as máquinas.
- [ ] Preparar faixas de contas sem sobreposição.
- [ ] Gerador 1: 2.500 VUs, contas 1–2.500.
- [ ] Gerador 2: 2.500 VUs, contas 2.501–5.000.
- [ ] Gerador 3: 2.500 VUs, contas 5.001–7.500.
- [ ] Gerador 4: 2.500 VUs, contas 7.501–10.000.
- [ ] Iniciar os geradores na mesma janela.
- [ ] Coletar amostras completas de todos.
- [ ] Consolidar histogramas/amostras para calcular P95 e P99 globais; não tirar média dos P95s individuais.
- [ ] Verificar autenticação de todas as faixas.
- [ ] Verificar zero sobreposição de identidades.
- [ ] Verificar que API, banco e geradores não compartilhem CPU/memória de modo a distorcer a medição.
- [ ] Repetir o teste três vezes.
- [ ] Guardar scripts, parâmetros, versão, relatórios e métricas de infraestrutura.
- [ ] Obter aprovação formal do resultado.

**Bloqueio conhecido:** não existe staging configurado no repositório. O endereço de exemplo em backend/load-tests/README.md é placeholder, não endpoint real. Não usar produção para suprir essa ausência.

## 17. Testes de resiliência e falhas

- [ ] Derrubar uma réplica da API sob carga.
- [ ] Reiniciar uma réplica durante login.
- [ ] Reiniciar uma réplica durante pedido.
- [ ] Simular indisponibilidade do banco.
- [ ] Simular failover do banco.
- [ ] Simular perda do Redis.
- [ ] Simular fila indisponível.
- [ ] Simular worker interrompido.
- [ ] Simular timeout do gateway.
- [ ] Simular webhook atrasado, duplicado e fora de ordem.
- [ ] Simular indisponibilidade de e-mail.
- [ ] Simular indisponibilidade de push.
- [ ] Simular DNS com falha temporária.
- [ ] Simular perda de rede entre serviços.
- [ ] Confirmar que pedidos já confirmados não são duplicados.
- [ ] Confirmar que pagamentos não são duplicados.
- [ ] Confirmar recuperação automática ou procedimento documentado.
- [ ] Confirmar que dados permanecem íntegros.
- [ ] Confirmar que a aplicação retorna ao SLO após a falha.

## 18. Operação, suporte e incidentes

- [ ] Definir responsável pelo backend.
- [ ] Definir responsável por infraestrutura e banco.
- [ ] Definir responsável por segurança.
- [ ] Definir processo de plantão e escalonamento.
- [ ] Criar runbook de indisponibilidade da API.
- [ ] Criar runbook de falha de login.
- [ ] Criar runbook de saturação do banco.
- [ ] Criar runbook de falha do Redis.
- [ ] Criar runbook de fila acumulada.
- [ ] Criar runbook de falha de pagamento.
- [ ] Criar runbook de inconsistência financeira.
- [ ] Criar runbook de ataque e abuso.
- [ ] Criar runbook de recuperação de backup.
- [ ] Criar runbook de rollback.
- [ ] Criar procedimento de comunicação ao usuário.
- [ ] Registrar incidentes e causa-raiz.
- [ ] Executar exercícios de recuperação.
- [ ] Revisar planos após cada incidente.

## 19. Critérios finais de liberação para 10.000 usuários

Só marcar a seção como aprovada depois de todas as evidências abaixo existirem.

- [ ] 10.000 sessões autenticadas simultâneas no perfil de uso definido.
- [ ] 10.000 identidades de teste distintas.
- [ ] P95 de leitura comum abaixo de 1 segundo.
- [ ] P99 de leitura comum abaixo de 2 segundos.
- [ ] P95 de login dentro do SLO definido.
- [ ] P95 de criação de pedido dentro do SLO definido.
- [ ] Erros HTTP inesperados abaixo de 1%.
- [ ] Sem 429 indevido para tráfego legítimo dentro dos limites contratados.
- [ ] Sem 5xx por saturação.
- [ ] Sem pool esgotado.
- [ ] Sem OOM.
- [ ] Sem deadlock.
- [ ] Sem pedido duplicado.
- [ ] Sem cobrança ou estorno duplicado.
- [ ] Sem estoque negativo.
- [ ] Sem perda de integridade do ledger.
- [ ] Sem vazamento de dados entre tenants.
- [ ] Rate limiting distribuído validado.
- [ ] Failover da API validado.
- [ ] Recuperação do banco validada.
- [ ] Backup restaurado com sucesso.
- [ ] Observabilidade e alertas ativos.
- [ ] Rollback testado.
- [ ] Revisão de segurança concluída.
- [ ] Três execuções distribuídas de 10.000 VUs aprovadas.
- [ ] Documentação operacional e responsáveis definidos.
- [ ] Aprovação final de produto, engenharia e operação registrada.

## 20. Ordem recomendada de trabalho

1. [ ] Corrigir o P95 de login observado no baseline de 100 VUs.
2. [ ] Repetir 100 VUs até passar com os limites originais.
3. [x] Corrigir rotação concorrente de refresh token e adicionar teste de replay; integrado em `main` (`19b9499`), PR #3 com CI aprovado.
3. [ ] Concluir e ampliar os testes de escrita de pedidos.
4. [x] Reexecutar e aprovar o diagnóstico single-host de 1.000 sessões pré-autenticadas; [run 41561325855](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41561325855). O resultado anterior de 1,8558% de falhas foi superado, mas ainda falta validação distribuída em staging.
5. [ ] Implementar rate limiting distribuído.
6. [ ] Dimensionar e validar pool do Prisma/PostgreSQL para várias réplicas.
7. [ ] Criar ambiente de staging e serviços necessários.
8. [ ] Instrumentar métricas e alertas completos.
9. [ ] Executar 250, 500 e 1.000 VUs em infraestrutura separada.
10. [ ] Executar 2.500, 5.000, 7.500 e 10.000 VUs distribuídos.
11. [ ] Executar testes de endurance, falhas e recuperação.
12. [ ] Fechar segurança, privacidade, release mobile e operação.
13. [ ] Aprovar três execuções representativas de 10.000 VUs.
14. [ ] Só então declarar capacidade comprovada para a meta definida.

---

## Registro de execução

Atualizar esta tabela a cada rodada relevante:

| Data | Commit | Cenário | VUs configurados | VUs ativos ao parar | Resultado | Evidência |
|---|---|---|---:|---:|---|---|
| 02/11/2026 | 67f17bd | Smoke autenticado | 1 | 1 | Aprovado | [Actions 41506231664](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41506231664) |
| 02/11/2026 | 67f17bd | Escrita de pedidos | 25 | 25 | Aprovado | [Actions 41506231664](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41506231664) |
| 02/11/2026 | 67f17bd | Leitura/autenticação | 100 | Interrompido por threshold | Reprovado: login P95 5.448 ms | [Actions 41506231664](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41506231664) |
| 02/11/2026 | 67f17bd | Diagnóstico single-host com login por VU | 1.000 | ~200 no abort | Reprovado: HTTP failures 5,08%; login P95 10.001 ms | [Actions 41506231664](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41506231664) |
| 03/11/2026 | 0978a4c | Diagnóstico single-host com sessões pré-autenticadas | 1.000 | 1.000 | Aprovado no threshold diagnóstico: 38.931 iterações, 119.797 requisições, leitura P95 ~148,0 ms, 0% falhas HTTP, checks 100% | [Actions 41561325855](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41561325855) |

**Regra de manutenção:** não marcar item como concluído apenas porque existe um arquivo, endpoint, mock ou teste unitário. Registrar separadamente implementação, teste automatizado, teste de integração, teste de carga e aprovação operacional.
