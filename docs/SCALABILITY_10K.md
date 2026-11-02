# NEXUS Delivery — plano de escalabilidade para 10.000 sessões

O checklist operacional completo e o estado de cada atividade estão em [docs/10K_READINESS_MASTER_CHECKLIST.md](10K_READINESS_MASTER_CHECKLIST.md).

## Estado medido — execução mais recente

Snapshot de 2 de novembro de 2026, commit 67f17bd:
[workflow backend-ci 41506231664](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41506231664).

### Verificações aprovadas

- Frontend checks: sucesso.
- Backend quality: sucesso — instalação, Prisma Client, migrations, lint, TypeScript, testes unitários, build e seed.
- Build da imagem Docker: sucesso.
- Inicialização de API e PostgreSQL isolados: sucesso.
- Health check: sucesso.
- Smoke test autenticado: sucesso.
- Seed de 10.000 clientes e endereços distintos no banco descartável: executado com sucesso.
- Teste de escrita com 25 VUs: 547 iterações, 1.770 requisições, zero falhas HTTP e 100% dos checks; login P95 ~385 ms; criação de pedido P95 ~24,1 ms.

### Testes reprovados

**Leitura/autenticação com 100 VUs**
- Login P95: ~5.448 ms, acima do limite de 5.000 ms.
- Leitura P95: ~786 ms.
- Falhas HTTP observadas: 0%.
- Checks funcionais: 100%.
- Resultado geral: reprovado pelo threshold de latência do login.

**Diagnóstico single-host configurado para até 1.000 VUs**
- Interrompido com aproximadamente 200 VUs ativos.
- Falhas HTTP: ~5,08%, acima do threshold diagnóstico de 5%.
- Login P95: ~10.001 ms.
- Leitura P95: ~831 ms nas respostas medidas.
- Total de requisições: 11.210; taxa média reportada durante a execução: ~72 req/s.
- Resultado geral: reprovado/interrompido. Não comprova 1.000 VUs sustentados.

**10.000 VUs distribuídos**
- Ainda não executados.
- O repositório não contém um endpoint ou credenciais de staging configurados.
- O diagnóstico single-host do GitHub Actions não substitui teste distribuído.
- Não usar produção nem o notebook do desenvolvedor como alvo/gerador.

## Histórico de referência

Um teste anterior de 100 VUs (run 41495343235, commit anterior e pequeno conjunto de contas) reportou 6.831 requisições, 62,84 req/s, P95 de 616,8 ms, pico de 2.309 ms e zero falhas HTTP. A execução reutilizava poucas contas e não é comparável ao cenário atual com 10.000 identidades distintas. Deve ser tratada apenas como referência histórica.

## Otimizações e implementações presentes

- Login com tipo explícito consulta somente o repositório correspondente.
- Rate limiter em memória com limpeza periódica e limite de cardinalidade.
- Perfil k6 com conta exclusiva por VU.
- Seed isolado cria clientes e endereços fictícios em lotes.
- Índices compostos para endereços, pedidos e entregas.
- Compose de carga publica em loopback, usa banco temporário e provedor MOCK.
- O script bloqueia alvo remoto por padrão; staging remoto exige autorização explícita pelo parâmetro próprio.

## Limites conhecidos

- Rate limiter atual é por processo; múltiplas réplicas precisam de estado distribuído (por exemplo Redis com incremento atômico e TTL).
- Pool Prisma/PostgreSQL de produção ainda precisa ser dimensionado para o número máximo de réplicas.
- O CI roda gerador k6, API e PostgreSQL no mesmo runner; útil para regressão, não é prova de capacidade distribuída.
- Teste real de 10.000 VUs requer geradores k6 independentes, API escalada, PostgreSQL independente e observabilidade.
- Staging e geradores distribuídos não estão configurados.
- O computador local de desenvolvimento não deve executar 10.000 VUs.

## Critérios de aceitação para declarar 10.000

- 10.000 VUs ativos com identidades distintas e perfil de uso definido.
- P95 de leitura comum abaixo de 1 segundo e P99 abaixo de 2 segundos.
- P95 de login e criação de pedido dentro dos SLOs.
- Erros inesperados abaixo de 1%, sem 429 indevidos ou 5xx por saturação.
- Sem esgotamento do pool, OOM, deadlock ou perda de integridade.
- Testes de escrita, idempotência e concorrência separados.
- API em múltiplas réplicas e banco independente.
- Três execuções distribuídas aprovadas.
- Evidências de métricas, capacidade, custo e recuperação arquivadas.

Até esses critérios serem medidos, 10.000 é uma meta de capacidade, não uma capacidade certificada.

## Próxima ação técnica

1. Investigar o custo de cada etapa de autenticação e o motivo de login P95 acima de 5 segundos no baseline.
2. Repetir 100 VUs com o threshold original.
3. Diagnosticar a taxa de falhas de 5,08% no ensaio single-host.
4. Preservar os thresholds funcionais; não transformá-los em aprovação relaxando limites.
5. Preparar staging e geradores independentes antes do ensaio de 10.000 VUs.
