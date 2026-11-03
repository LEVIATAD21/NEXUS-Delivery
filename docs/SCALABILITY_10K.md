# NEXUS Delivery — plano de escalabilidade para 10.000 sessões

O checklist operacional completo e o estado de cada atividade estão em [docs/10K_READINESS_MASTER_CHECKLIST.md](10K_READINESS_MASTER_CHECKLIST.md).

## Estado medido — 2 de novembro de 2026

**Branch:** main.  
**Commit de código atual:** `c7fc6145a969e627779308bbe90ca5ef7b543784` (inclui `SharedArray` para os JWTs do k6).  
**Backend CI atual:** [execução 41556043579](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41556043579) — em andamento no momento do snapshot.  
**Frontend checks atual:** [execução 41556043629](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41556043629) — sucesso.  
**Baseline anterior de 100 VUs pré-autenticados:** passo aprovado no [backend-ci 41555221898](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41555221898); demais cenários ainda em execução no snapshot.  
**Execução de carga anterior:** [backend-ci 41510702598](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41510702598).

### Verificações aprovadas

- Backend quality: lint, TypeScript, testes unitários, build e seed — sucesso.
- Build Docker — sucesso.
- Compose isolado, PostgreSQL e API — iniciaram corretamente.
- Health check — sucesso.
- Smoke autenticado: cliente, restaurante e entregador — sucesso.
- Criação de pedido e replay sequencial da mesma `Idempotency-Key` — sucesso; replay devolveu a resposta original.
- Seed de 10.000 clientes e 10.000 endereços fictícios distintos — sucesso.
- Geração de 10.000 JWTs temporários distintos e exportação do arquivo para o runner — sucesso. Os tokens são usados apenas no diagnóstico de sessões; não são incluídos nos relatórios k6.

### Baseline de sessões autenticadas — 100 VUs

Uma execução anterior do CI registrou 2.205 iterações, 7.019 requisições, 64,385 req/s, P95 de login de 233,4 ms, P95 de leitura de 18,7 ms, zero falhas HTTP e 100% dos checks. Esse resultado isolado não demonstrou estabilidade repetível.

O log adicional enviado em 2 de novembro de 2026 para `github-actions-100vus-reads` apresentou:
- VUs reais máximos observados: 95 (100 configurados).
- Iterações concluídas: 143; interrompidas: 95.
- Requisições HTTP: 891; taxa reportada: ~29,74 req/s.
- Login P95: **5.204,7 ms**, acima do limite de 5.000 ms.
- Leitura P95: 764,4 ms, abaixo do limite de 1.000 ms.
- Falhas HTTP: 0%; checks funcionais: 100%.
- Resultado: **reprovado pelo threshold de login**, com interrupção antecipada. O teste misturava login por senha e leitura autenticada; não deve ser tratado como prova de falha das rotas de leitura.

Correção aplicada: o baseline de 100 VUs usa JWTs pré-emitidos para medir sessões autenticadas sem o custo de bcrypt no caminho de carga; esses tokens são lidos com `SharedArray` do k6 para evitar uma cópia integral do dataset por VU. O teste de 25 VUs mantém login real por senha junto com criação concorrente de pedidos. O resultado do novo perfil de 100 VUs só será considerado aprovado após a execução do CI desta revisão.

### Escrita concorrente de pedidos — 25 VUs

- VUs reais máximos: 25.
- Iterações: 540.
- Requisições HTTP: 1.749.
- Vazão média reportada: 15,921 req/s.
- Login P95: 217,9 ms.
- Criação de pedido P95: 28,3 ms.
- Falhas HTTP: 0%.
- Checks funcionais: 100%.
- Resultado: **aprovado pelos thresholds desta execução**.

### Recursos observados durante a execução

- Backend: pico amostrado de CPU ~93,7%; memória ~89 MiB.
- PostgreSQL: pico amostrado de CPU ~6,9%; memória ~74 MiB.
- Conexões PostgreSQL: pico observado de 16 no snapshot do monitor.
- Locks aguardando: zero nas amostras.
- Essas métricas pertencem ao runner hospedado do CI e não representam dimensionamento de produção.

### Diagnóstico single-host de sessões — até 1.000 VUs

A execução anterior 41510702598 usou JWTs pré-emitidos e completou a rampa até 1.000 VUs configurados:
- Máximo observado no gauge `vus_max`: 1.000.
- Iterações concluídas: 30.623.
- Requisições: 94.874; média reportada ~283 req/s.
- P95 de leitura: ~540,4 ms; P95 de HTTP: ~540,3 ms.
- Falhas HTTP: **2,11%** (2.002/94.874); checks: **97,89%** (threshold diagnóstico >95% passou).
- Houve timeout de uma requisição de leitura (~10 s) e latência máxima reportada de ~10,03 s.
- Interpretação: o ensaio atingiu 1.000 VUs em um único host, mas não atende ao critério de produção de menos de 1% de erros. O CI do commit `952b6af` repetiu o cenário e aprovou o passo de 100 VUs pré-autenticados; o restante do run ainda estava em andamento. O commit `c7fc614` acrescenta `SharedArray` e precisa concluir seu próprio CI antes da validação final.

### Histórico de falha — login em carga

Em execuções anteriores, o baseline de login apresentou variação e chegou a reprovar o P95 de 5 s. No diagnóstico single-host anterior, com login realizado por VU, a execução atingiu 283 VUs reais e foi interrompida quando a taxa de falhas HTTP chegou a cerca de 5,1%; o P95 de login chegou a aproximadamente 10 s. Esse resultado indicou pressão no backend, mas não mediu isoladamente a capacidade de sessões já autenticadas.

## 10.000 VUs distribuídos

- Ainda não executados em infraestrutura distribuída independente.
- O repositório não contém endpoint ou credenciais de staging configurados.
- O diagnóstico single-host do GitHub Actions não substitui teste distribuído.
- Não usar produção nem o notebook do desenvolvedor como alvo ou gerador.
- O plano com quatro geradores independentes está em [backend/load-tests/README.md](../backend/load-tests/README.md).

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
