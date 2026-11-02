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
6. Só depois do smoke test aprovado inicia a rampa do k6: 100 até 1.000 VUs.
7. Monitora a memória disponível e interrompe o k6 se cair abaixo de 1,2 GiB.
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
