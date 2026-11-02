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

O script aceita até 10.000 VUs. Execute em um gerador de carga dimensionado:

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
restaurantes ou 10.000 entregadores.

## Execução distribuída em quatro geradores k6

Para 10.000 VUs, distribua o teste em quatro máquinas geradoras (2.500 VUs
por máquina), todas apontando para o mesmo ambiente de staging isolado. Cada
máquina precisa ter o mesmo script/versão k6, rede com o backend de staging,
contas seed preparadas e relógios sincronizados.

Execute uma linha por gerador, ajustando o offset:

```bash
# Gerador 1
LOAD_TEST_USER_OFFSET=0  MAX_VUS=10000 LOAD_TEST_USER_COUNT=10000 \
ALLOW_REMOTE_TARGET=STAGING_ONLY BASE_URL=https://staging-api.example.test/api/v1 \
k6 run --execution-segment '0:1/4' \
  --execution-segment-sequence '0,1/4,2/4,3/4,1' \
  -e LOAD_TEST_USER_OFFSET=0 -e LOAD_TEST_USER_COUNT=10000 -e MAX_VUS=10000 \
  -e ALLOW_REMOTE_TARGET=STAGING_ONLY -e BASE_URL=https://staging-api.example.test/api/v1 \
  backend/load-tests/stress.js

# Geradores 2, 3 e 4: offsets 2500, 5000 e 7500; segmentos 1/4:2/4,
# 2/4:3/4 e 3/4:1, respectivamente.
```

Use um host de staging alcançável pelos quatro geradores; não exponha o
Compose local em uma interface pública. Cada segmento usa uma faixa disjunta
de contas: 1-2500, 2501-5000, 5001-7500 e 7501-10000.

A execução segmentada do k6 produz relatórios por gerador. Agregue as métricas
antes de avaliar percentis globais; não calcule o P95 global como média dos
P95s individuais. Os thresholds locais são avaliados por instância, portanto
a aceitação final precisa considerar os dados agregados.
