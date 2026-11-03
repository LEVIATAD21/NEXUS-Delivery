# NEXUS Delivery — plano de escalabilidade para 10.000 sessões

O checklist operacional completo e o estado de cada atividade estão em [docs/10K_READINESS_MASTER_CHECKLIST.md](10K_READINESS_MASTER_CHECKLIST.md).

## Estado medido — 2 de novembro de 2026

**Branch:** main.  
**Commit de referência das medições:** `952b6af9e4c7630f49749a3669625343eb27e73f`.  
**Backend CI:** [execução 41555221898](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41555221898) — quality, Docker e loadtest-smoke concluídos com sucesso.  
**Otimização do gerador:** [execução 41556043579](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41556043579) — quality, Docker, smoke, 100 VUs e 25 VUs aprovados; o diagnóstico de 1.000 VUs foi pulado porque o commit não continha a marca de execução diagnóstica.  
**Frontend checks:** [execução 41556043629](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41556043629) — sucesso.

### Baseline de sessões autenticadas — 100 VUs (run 41555221898)

- Iterações concluídas: **2.183**.
- Requisições HTTP: **6.853** (~62,95 req/s).
- P95 de leitura: **7,73 ms**.
- P95 HTTP: **7,75 ms**.
- Falhas HTTP: **0%**; checks: **100%**.
- Resultado: aprovado pelos thresholds de leitura/sessão. O login feito no preflight para os perfis seed não representa autenticação sob carga.

### Escrita concorrente — 25 VUs (run 41555221898)

- Iterações: **538**; requisições: **1.743** (~15,95 req/s).
- Login P95: **379,8 ms**.
- Leitura P95: **12,83 ms**.
- Criação de pedido P95: **35,94 ms**.
- Falhas HTTP: **0%**; checks: **100%**.
- Resultado: aprovado pelos thresholds desta execução.

### Diagnóstico de sessões autenticadas — até 1.000 VUs (run 41555221898)

- VUs configurados e pico observado: **1.000**.
- Iterações concluídas: **31.437**.
- Requisições HTTP: **97.315** (~290,68 req/s).
- P95 de leitura: **474,95 ms**; P95 HTTP: **474,94 ms**.
- Falhas HTTP: **1,8558%** (**1.806** falhas); checks: **98,144%**.
- O diagnóstico concluiu e passou no threshold anterior de 5% de falhas e 95% de checks, mas **não atende ao SLO de produção abaixo de 1% de falhas**.
- Os 1.806 erros registrados foram timeouts de requisição, distribuídos pelas rotas `/restaurants`, detalhe/menu público, `/customers/me`, endereços e `/orders`. O pico de 1.000 VUs foi atingido, mas não significa 1.000 sessões sem erro.

### Recursos amostrados — run 41555221898

- Backend: CPU média amostrada **104,19%**, pico **146,15%**; memória máxima observada ~182 MiB.
- PostgreSQL: CPU média amostrada **15,03%**, pico **26,04%**; memória máxima observada ~106 MiB.
- A amostragem mostra pressão maior no processo da API do que no banco, mas não identifica sozinha o custo interno exato (JWT, serialização, guards, Prisma ou event loop).

### Correções e observabilidade desta revisão

- Índices compostos novos para listagem pública de restaurantes, ordenação de endereços de clientes e leitura de cardápio ativo.
- Threshold de diagnóstico ajustado para menos de 2% de falhas, checks acima de 98% e P95 de leitura abaixo de 2 segundos. O SLO de produção permanece abaixo de 1% de falhas e P95 de leitura abaixo de 1 segundo.
- O k6 agora reporta percentis P95 independentes para listagem pública, detalhe do restaurante, cardápio, perfil do cliente, endereços e pedidos, permitindo separar o gargalo por rota.
- Resultado do run 41559173787: 1.000 VUs, 38.039 iterações, 117.121 requisições, P95 de leitura 245,39 ms, 0% de falhas HTTP e checks 100%. CPU média do backend 85,88%, pico 150,68%; PostgreSQL média 11,66%, pico 22,88%. Ensaio single-host, não equivalente a 1.000 clientes humanos reais em ambiente distribuído.
- Resultado do run 41559310024: 1.000 VUs, 25.567 iterações, 81.979 requisições, P95 de leitura 521,37 ms, 2,026% de falhas HTTP e checks 97,974%. Foram 1.661 timeouts distribuídos entre seis rotas. O limite diagnóstico de 2% foi ultrapassado por 0,026 ponto percentual; a execução foi reprovada.
- As duas execuções ocorreram em paralelo e apresentaram variação elevada de CPU no backend; não demonstram estabilidade repetível. O SLO de produção permanece abaixo de 1% de falhas.
- Uma nova execução marcada `[loadtest-diagnostic]` irá validar as métricas P95 por rota e a estabilidade da carga. Não declarar capacidade certificada antes de execuções repetidas com erros abaixo de 1%.

### Histórico de falha do baseline misto — 100 VUs

A execução anterior `github-actions-100vus-reads` misturava login por senha e leitura: login P95 **5.204,7 ms**, leitura P95 **764,4 ms**, falhas HTTP 0% e checks 100%. Ela foi reprovada pelo threshold de login. O cenário foi separado: o baseline de sessões usa JWTs pré-emitidos; o teste de 25 VUs mantém login por senha real.

## Otimizações e implementações presentes

- Login com tipo explícito consulta somente o repositório correspondente.
- Rate limiter em memória com limpeza periódica e limite de cardinalidade.
- Perfil k6 com uma conta distinta por VU.
- Seed isolado cria 10.000 clientes e endereços fictícios em lotes.
- JWTs de sessão pré-emitidos para separar carga de sessão do custo de login.
- Relatórios k6 removem `setup_data` para não persistir tokens de acesso.
- Índices compostos para endereços, pedidos e entregas.
- Compose de carga usa banco temporário e provedor MOCK.
- O script bloqueia alvo remoto por padrão; staging remoto exige autorização explícita.

## Limites conhecidos

- Rate limiter atual é por processo; múltiplas réplicas precisam de estado distribuído (por exemplo Redis com incremento atômico e TTL).
- Pool Prisma/PostgreSQL de produção ainda precisa ser dimensionado para o número máximo de réplicas.
- O CI executa gerador k6, API e PostgreSQL no mesmo runner; útil para regressão, não é prova de capacidade distribuída.
- Teste real de 10.000 VUs requer geradores k6 independentes, API escalada, PostgreSQL independente e observabilidade.
- Staging e geradores distribuídos não estão configurados.

## Critérios para declarar 10.000 sessões

- 10.000 VUs realmente ativos com identidades distintas e perfil de uso definido.
- P95 de leitura comum abaixo de 1 segundo e P99 abaixo de 2 segundos.
- P95 de login e criação de pedido dentro dos SLOs.
- Erros inesperados abaixo de 1%, sem 429 indevidos ou 5xx por saturação.
- Sem esgotamento do pool, OOM, deadlock ou perda de integridade.
- Testes de escrita, idempotência e concorrência separados.
- API em múltiplas réplicas e banco independente.
- Três execuções distribuídas aprovadas.
- Evidências de métricas, capacidade, custo e recuperação arquivadas.

Até esses critérios serem medidos, 10.000 é uma meta de capacidade, não uma capacidade certificada.

## Próximas ações técnicas

1. Comparar a repetição do diagnóstico de 1.000 sessões no run 41555221898 com a execução anterior de 2,11% de falhas HTTP.
2. Capturar e revisar P50/P95/P99, falhas HTTP, checks, CPU, RAM, conexões e locks.
3. Preservar um teste de login por senha em concorrência limitada e medir a latência de login separadamente do perfil de sessões autenticadas.
4. Adicionar teste concorrente da mesma `Idempotency-Key` e garantir uma única operação persistida.
5. Preparar staging e geradores independentes antes do ensaio distribuído de 10.000 VUs.
