# NEXUS Delivery — plano de escalabilidade para 10.000 sessões

## Estado medido

O teste isolado no GitHub Actions atingiu 100 VUs:
- 6.831 requisições em 1m45s de rampa/sustentação;
- 62,84 requisições por segundo;
- P95 de 616,8 ms;
- pico de 2.309 ms;
- 0 falhas HTTP observadas;
- 100% dos checks funcionais aprovados.

A execução usou o limitador padrão, mas ainda reutilizava um conjunto pequeno de contas. Não é uma prova de 10.000 usuários. O seed de carga desta versão cria 10.000 clientes/endereço distintos para evitar esse viés no próximo ciclo.

## Otimizações publicadas

- Login com `tipo` explícito consulta somente o repositório correspondente, evitando consultas e comparações bcrypt desnecessárias.
- Limpeza do rate limiter em memória deixa de varrer o mapa em cada novo IP e aplica limite de cardinalidade para proteger a memória.
- Perfil k6 não consulta /health artificialmente em cada iteração.
- Teste de carga usa IP sintético por VU apenas no Compose local; o rate limit normal permanece ligado.
- Seed isolado cria clientes e endereços fictícios em lotes.
- Índices compostos para listagem de endereços, pedidos, ofertas/entregas e expiração de pedidos.

## Limites conhecidos

- Rate limiter atual é por processo; para múltiplas réplicas precisa de armazenamento distribuído (por exemplo Redis com incremento atômico e TTL).
- Prisma/PostgreSQL precisa de pool dimensionado pela soma de conexões de todas as réplicas; não elevar connection_limit sem calcular max_connections e PgBouncer.
- O job de CI roda API, banco e k6 no mesmo runner compartilhado. É útil para regressão comparativa, mas não representa infraestrutura de produção nem serve como prova de 10k VUs.
- Um teste de 10k concorrentes representativo precisa de geradores k6 distribuídos, API em múltiplas réplicas e PostgreSQL independente, além de métricas de CPU, memória, pool, locks, IOPS e rede.
- Não executar 10k VUs na máquina local de 8 GB: o gerador de carga pode saturar antes do serviço.

## Critério de aceitação para declarar 10k

- 10.000 VUs conectados e executando o perfil autenticado com 10.000 identidades distintas.
- P95 abaixo de 1 segundo em endpoints de leitura comuns; P99 abaixo de 2 segundos.
- Erros HTTP abaixo de 1%, sem 429 falsos nem 5xx.
- Sem esgotamento de pool, filas de conexões, OOM, deadlock ou perda de integridade.
- Testes de criação/idempotência/concorrência de pedido separados e com dados próprios.
- Repetição do ensaio pelo menos três vezes em infraestrutura de staging dimensionada.

Até esses critérios serem medidos, 10.000 é uma meta de capacidade e não uma capacidade certificada.


## Resultado da última regressão de carga (2 nov 2026)

A validação de baseline de 100 VUs mais recente não atingiu os thresholds configurados:
- O P95 de login medido ficou em aproximadamente 5,13 s, acima do limite de 5 s.
- No ensaio diagnóstico seguinte, o P95 de login ficou em aproximadamente 7,15 s; o P95 de leitura ficou em aproximadamente 1,04 s e o P95 de criação de pedido em aproximadamente 4,12 s.
- A progressão diagnóstica foi interrompida aos 100 VUs por violação dos thresholds de leitura e criação de pedido; não chegou a 1.000 nem 10.000 VUs.
- O banco isolado criou as 10.000 contas e endereços, e o smoke test autenticado passou. Isso comprova preparação de dados e funcionamento básico, não capacidade simultânea.

A próxima bateria separa leituras autenticadas de criação concorrente de pedidos, aumenta o pool do Prisma apenas no ambiente efêmero de teste (30 conexões, abaixo do limite padrão de 100 do PostgreSQL), relaxa thresholds somente no modo diagnóstico e coleta amostras de CPU/memória/conexões. O baseline funcional mantém os limites estritos. O diagnóstico de um único host termina em no máximo 1.000 VUs; 10.000 VUs continuam dependendo de staging e geradores distribuídos independentes.
