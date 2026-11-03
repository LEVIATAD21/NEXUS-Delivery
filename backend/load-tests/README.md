# Testes de carga do NEXUS Delivery

## Execução local isolada

Execute a partir da raiz do repositório:

```bash
bash backend/load-tests/run-local.sh
```

Pré-requisitos:
- k6 instalado;
- Podman com `podman-compose` ou `podman compose`, ou Docker Compose conectado ao Podman;
- curl e Python 3;
- espaço livre para construir a imagem e criar um banco temporário.

## O que o script faz

1. Cria um projeto Compose com nome único para cada execução.
2. Sobe um PostgreSQL novo e o backend do próprio repositório.
3. Aplica as migrações e cria contas fictícias de seed.
4. Publica a API apenas em `127.0.0.1:13001` (ou `NEXUS_LOADTEST_PORT`).
5. Confirma health check e login dos perfis cliente, restaurante e entregador.
6. Só depois do smoke test aprovado inicia a rampa progressiva do k6, até MAX_VUS (limite de 10.000 VUs).
7. O smoke envia duas criações de pedido simultâneas com a mesma `Idempotency-Key`, aceita somente a resposta original ou `409 IDEMPOTENCY_IN_PROGRESS`, repete a chave sequencialmente e confirma que apenas um pedido foi persistido.
7. Monitora a memória disponível e interrompe o k6 se cair abaixo de 1,2 GiB por padrão (ajustável com MIN_AVAILABLE_KB).
8. Salva logs e resumo JSON em `backend/load-tests/results/`.
9. Ao terminar, remove somente os containers, rede e volume temporários do projeto único criado para aquela execução.

O script não lê `backend/.env`; o banco e as credenciais de teste são isolados e definidos em `docker-compose.loadtest.yml`. Assim, uma senha diferente na configuração de desenvolvimento não causa falso 401 no teste.

## Segurança e escopo

- Nunca configure `BASE_URL` para produção.
- A porta fica vinculada a loopback, não à rede externa.
- São usadas apenas contas de demonstração e o provedor de pagamento MOCK.
- O banco efêmero do teste é removido no cleanup; não use esse projeto Compose para dados que queira preservar.
- A porta padrão 13001 evita interferir no backend que já esteja rodando em 13000.
- Para escolher outra porta: `NEXUS_LOADTEST_PORT=13002 bash backend/load-tests/run-local.sh`.

## Interpretação

- O smoke test precisa passar antes da carga.
- HTTP 401 no preflight significa credencial/seed não correspondente.
- HTTP 429 indica rate limiting, não necessariamente saturação.
- Threshold de latência ou erro abortado identifica falha da meta definida, não capacidade máxima universal.
- Os VUs medem chamadas HTTP concorrentes neste ambiente local; não equivalem diretamente a clientes humanos em produção.

Execute com `bash`, não use `source`. O script roda em um processo filho e não encerra o terminal interativo.

## Teste de 10.000 usuários virtuais

O script aceita até 10.000 VUs. O job padrão do GitHub Actions limita o diagnóstico de um único host a 1.000 VUs; esse número é apenas um ensaio local da aplicação, banco e gerador compartilhando recursos. O teste representativo de 10.000 VUs exige staging externo e geradores distribuídos, conforme a seção abaixo. Execute 10.000 VUs somente em infraestrutura dimensionada:

    MAX_VUS=10000 bash backend/load-tests/run-local.sh

Não execute 10.000 VUs em uma máquina pequena. O gerador também consome CPU, memória, sockets e portas; se ele saturar primeiro, o resultado não mede o backend. O limite de memória interrompe a execução como proteção, não como aprovação.

Para um ensaio representativo de 10.000 VUs:
- use um gerador de carga dimensionado ou vários geradores k6 distribuídos;
- mantenha o gerador separado do backend e do PostgreSQL;
- monitore CPU, memória, pool de conexões, conexões ativas, locks e I/O do PostgreSQL;
- avance por 100, 250, 500, 1.000, 2.500, 5.000, 7.500 e 10.000 VUs somente quando erros e P95 estiverem dentro dos thresholds;
- mantenha o smoke test de autenticação aprovado antes de cada rampa.

A rampa de 10.000 VUs é um cenário de teste, não uma garantia de capacidade. A capacidade real depende do hardware, número de réplicas, PostgreSQL, pool de conexões, rede, cache e perfil de requisições.

## Limitação de requisições no teste

O k6 envia um endereço de origem sintético por VU no header `X-Forwarded-For`.
Isso é válido apenas no Compose isolado, publicado em loopback, cujo Express está
configurado para confiar em um salto de proxy. O teste mantém o limite padrão do
backend (120 requisições por minuto por IP/rota); não desliga a proteção para
fabricar um resultado melhor. Não copie os endereços sintéticos nem a configuração
de proxy para uma API pública.

## Dados de teste com contas distintas

O banco temporário cria até 10.000 clientes com e-mails de teste distintos e
um endereço principal para cada conta. Cada VU usa sua própria conta quando
MAX_VUS é menor ou igual a LOAD_TEST_USER_COUNT. As senhas são hashes de uma
única senha fictícia; esses dados existem apenas no volume temporário do Compose
e são removidos no cleanup.

O cenário principal representa clientes autenticados. O smoke test também
autentica os perfis de restaurante e entregador, mas não representa 10.000
restaurantes ou 10.000 entregadores. O resumo k6 apresenta P95 por rota nas séries
`route_restaurants_list_duration`, `route_restaurant_detail_duration`,
`route_restaurant_menu_duration`, `route_customer_profile_duration`,
`route_customer_addresses_duration` e `route_customer_orders_duration`.

O CI gera 10.000 JWTs de teste distintos no container temporário e carrega esse arquivo com `SharedArray` do k6, compartilhando os dados somente de leitura entre VUs em vez de duplicar a lista por runtime. Isso reduz a memória do gerador. O arquivo
é usado no baseline de 100 VUs (`LOAD_TEST_PREISSUED_TOKENS=1`). Esse cenário mede sessões
já autenticadas e não mistura a latência de bcrypt com a latência de leitura da API.
O teste de 25 VUs para criação concorrente de pedidos continua usando login por senha
em cada VU, preservando uma verificação real de autenticação sob concorrência limitada.
O diagnóstico de até 1.000 VUs também usa sessões pré-autenticadas. O arquivo JWT é
copiado para `/tmp` do runner, recebe permissão restrita, é removido no cleanup e
não deve ser incluído em artifacts ou versionado.

O modo de sessões pré-autenticadas não mede latência de login. A latência de login
deve ser avaliada separadamente, sem confundir o custo de bcrypt com a capacidade de
atendimento das rotas autenticadas.

## Execução distribuída em quatro geradores k6

O repositório não contém endpoint ou credenciais de staging. Não há execução distribuída automática habilitada enquanto essa infraestrutura não for configurada e validada.

Para um ensaio de 10.000 VUs com quatro geradores independentes, cada máquina executa
2.500 VUs contra o mesmo ambiente de staging isolado. Cada processo mantém uma faixa
disjunta de 2.500 contas; não misture os offsets nem aponte os geradores para produção.

Execute os quatro comandos simultaneamente, um por máquina:

```bash
# Gerador 1 — contas 1 a 2.500
k6 run -e MAX_VUS=2500 -e LOAD_TEST_USER_COUNT=10000 -e LOAD_TEST_USER_OFFSET=0 \
  -e CREATE_ORDERS=1 -e RUN_ID=generator-1 \
  -e ALLOW_REMOTE_TARGET=STAGING_ONLY -e BASE_URL=https://staging-api.example.test/api/v1 \
  backend/load-tests/stress.js

# Gerador 2 — contas 2.501 a 5.000
k6 run -e MAX_VUS=2500 -e LOAD_TEST_USER_COUNT=10000 -e LOAD_TEST_USER_OFFSET=2500 \
  -e CREATE_ORDERS=1 -e RUN_ID=generator-2 \
  -e ALLOW_REMOTE_TARGET=STAGING_ONLY -e BASE_URL=https://staging-api.example.test/api/v1 \
  backend/load-tests/stress.js

# Gerador 3 — contas 5.001 a 7.500
k6 run -e MAX_VUS=2500 -e LOAD_TEST_USER_COUNT=10000 -e LOAD_TEST_USER_OFFSET=5000 \
  -e CREATE_ORDERS=1 -e RUN_ID=generator-3 \
  -e ALLOW_REMOTE_TARGET=STAGING_ONLY -e BASE_URL=https://staging-api.example.test/api/v1 \
  backend/load-tests/stress.js

# Gerador 4 — contas 7.501 a 10.000
k6 run -e MAX_VUS=2500 -e LOAD_TEST_USER_COUNT=10000 -e LOAD_TEST_USER_OFFSET=7500 \
  -e CREATE_ORDERS=1 -e RUN_ID=generator-4 \
  -e ALLOW_REMOTE_TARGET=STAGING_ONLY -e BASE_URL=https://staging-api.example.test/api/v1 \
  backend/load-tests/stress.js
```

O staging deve conter previamente as 10.000 contas e endereços de teste, além do
restaurante e catálogo de teste. O `LOAD_TEST_USER_OFFSET` é somado ao ID local do VU,
produzindo faixas sem sobreposição. Todos os geradores devem iniciar praticamente
juntos e compartilhar o mesmo alvo e a mesma janela de medição.

O ensaio local do GitHub Actions que executa os 10.000 VUs no mesmo runner que a API
e o PostgreSQL é apenas diagnóstico de estresse: ele ajuda a encontrar falhas e
limites, mas não substitui o ensaio distribuído, pois o gerador e o serviço disputam
CPU, memória, rede e I/O no mesmo host.

A execução distribuída exige infraestrutura de staging e geradores realmente
separados. Não há credenciais ou alvo de staging configurados neste repositório;
não invente um endpoint nem use produção para suprir essa ausência.

As métricas de percentis precisam ser agregadas a partir das amostras de todos os
geradores. Não calcule o P95 global como média dos P95s individuais.
