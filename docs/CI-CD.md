# CI/CD — NEXUS Delivery

Este documento descreve os workflows, correções históricas e estado de validação observado no GitHub Actions.

## Workflows

| Workflow | Arquivo | Gatilho | Etapas |
|---|---|---|---|
| Frontend checks | `.github/workflows/frontend-checks.yml` | push/PR em `main` | `npm ci` → auditoria de dependências → `tsc --noEmit` → `expo config` → `expo-doctor` |
| backend-ci | `.github/workflows/backend-ci.yml` | push/PR alterando `backend/**` ou o próprio workflow | `npm ci` → `prisma generate` → `migrate deploy` → lint → typecheck → testes → build → seed → Docker build → testes k6 isolados |

O job `docker` depende de `quality`. Se quality falhar, o Docker job será ignorado. O job `loadtest-smoke` executa em ambiente Compose descartável com PostgreSQL e backend isolados.

## Últimas execuções verificadas — 2 de novembro de 2026 (horário de Brasília)

**Commit da revisão de índices:** aguardando CI.

- [x] Backend quality, Docker, baseline 100 VUs, escrita 25 VUs e diagnóstico de 1.000 VUs concluídos no [run 41555221898](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41555221898).
- [x] O diagnóstico desse run atingiu 1.000 VUs, 31.437 iterações e 97.315 requisições, mas registrou 1,8558% de falhas HTTP; não cumpre o SLO de produção abaixo de 1%.
- [x] Frontend checks do commit `c7fc614`: sucesso — [run 41556043629](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41556043629).
- [x] Backend CI do commit `c7fc614`: sucesso em quality, Docker, smoke, 100 VUs e 25 VUs — [run 41556043579](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41556043579). O diagnóstico de 1.000 VUs foi pulado por ausência da marca `[loadtest-diagnostic]`.
- [x] O frontend está em Expo SDK 58.0.0 e React Native 0.88.1; a configuração pública foi validada no CI.
- [x] Os JWTs pré-emitidos usam `SharedArray`; esta revisão adiciona índices compostos às leituras mais acionadas e executa novamente o diagnóstico.

### Evidência de carga anterior — run 41510702598

- Smoke autenticado: sucesso.
- Baseline com 100 VUs que misturava login por senha e leituras: **reprovado** pelo login P95 de 5.204,7 ms, acima do limite de 5.000 ms. Leituras P95 764,4 ms; falhas HTTP 0%; checks 100%.
- Escrita concorrente com 25 VUs: sucesso; 546 iterações, P95 de criação de pedido ~20,5 ms, login P95 ~379,5 ms, falhas HTTP 0%, checks 100%.
- Diagnóstico single-host com JWTs pré-emitidos, configurado para até 1.000 VUs: completou a rampa e atingiu o pico configurado de 1.000 VUs; 30.623 iterações e 94.874 requisições, ~283 req/s. P95 das leituras ~540,4 ms e P95 HTTP ~540,3 ms.
- O diagnóstico registrou **2,11% de falhas HTTP** (2.002 em 94.874 requisições), checks em 97,89% e ao menos um timeout de leitura de ~10 segundos. O limite diagnóstico permissivo de 5% foi atingido, mas o critério de produção de menos de 1% não foi. Portanto, trata-se de evidência de que o ensaio single-host chegou a 1.000 VUs, não de aprovação para produção ou 10.000 sessões.
- O job de carga do run 41510702598 terminou com falha por causa do baseline de 100 VUs; o diagnóstico de 1.000 VUs completou seu próprio threshold diagnóstico.

**Run anterior:** [backend-ci 41510702598](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41510702598).

O run `952b6af` separa o baseline de sessões pré-autenticadas do cenário de login por senha + escrita. O commit atual `c7fc614` também aplica `SharedArray` ao conjunto de JWTs. Atualizar os resultados depois que os runs 41555221898 e 41556043579 terminarem.

## Variáveis do quality

Nenhuma das variáveis abaixo é segredo de produção:
`DATABASE_URL` (Postgres 16 do CI), `JWT_SECRET` (dummy), `PAYMENT_PROVIDER=MOCK`, `MOCK_WEBHOOK_TOKEN` (dummy) e `SEED_PASSWORD` (exclusivo de teste).

## Problemas encontrados e correções

### 1. Frontend — npm ci e lockfile

O lockfile raiz foi sincronizado com o `package.json` e o workflow utiliza `npm ci` para instalação reproduzível.

### 2. Frontend — TypeScript compilava arquivos do backend

O tsconfig da raiz foi configurado para excluir `backend/` e manter a verificação do backend em seu próprio tsconfig.

### 3. Frontend — Expo Doctor

O manifesto atual fixa Expo SDK 58 (`expo ~58.0.0`) e React Native 0.88.1. No run 41555221818, `expo config --type public`, Expo Doctor e export Android concluíram com sucesso. Os registros históricos de SDK 54/18 checks pertencem a uma configuração anterior e não descrevem mais o manifesto atual.

### 4. Backend — npm 10 vs npm 11

O lockfile do backend foi sincronizado para ser aceito pelo npm do Node 22 usado pelo CI. A instalação reproduzível foi confirmada no workflow atual.

### 5. Backend — ts-jest

A opção `isolatedModules` foi movida para `compilerOptions` do TypeScript para evitar configuração depreciada.

### 6. Docker e runtime

O `Dockerfile` foi ajustado para que o build NestJS gere `dist/main.js` sem incluir scripts Prisma no bundle da aplicação. A construção da imagem passou no run 41506231664.

### 7. Seed sem segredo e sem contas demonstrativas em produção

O seed exige `SEED_PASSWORD` explícita e recusa execução em `NODE_ENV=production`. O seed de demonstração não deve ser usado como mecanismo de bootstrap de produção.

### 8. Teste de carga e preparação dos dados

O Compose de carga usa banco descartável, provedor MOCK e bind em loopback. O seed cria 10.000 clientes e endereços fictícios distintos. O alvo remoto é bloqueado por padrão no script k6; qualquer staging remoto requer autorização explícita.

## Pendências abertas

1. **Login acima do SLO no baseline de 100 VUs:** medir separadamente consulta de usuário, bcrypt, JWT e persistência do refresh token.
2. **Falhas HTTP no diagnóstico de 1.000 VUs:** investigar os timeouts e a pressão nas rotas de perfil/endereço; o run 41510702598 atingiu 1.000 VUs, concluiu a rampa, mas registrou 2,11% de falhas HTTP (critério de produção: abaixo de 1%) e latência máxima ~10,03 s.
3. **Rate limiting distribuído:** o guard atual usa memória local e não compartilha contadores entre réplicas.
4. **Staging:** configurar ambiente real de homologação com API, banco e serviços isolados.
5. **Carga distribuída:** configurar geradores k6 independentes e consolidar métricas de todas as máquinas.
6. **Auditoria de dependências:** o run 41555221818 identificou 11 vulnerabilidades moderadas no toolchain Expo/Metro; revisar a árvore e corrigir sem downgrade ou atualização forçada incompatível.
7. **Observabilidade:** preservar métricas e relatórios de cada execução e ampliar alertas.
8. **Alta disponibilidade:** múltiplas réplicas, failover, backup e recuperação ainda precisam de teste.

## Auditoria de dependências do frontend

Snapshot da auditoria executada no CI em 2 de novembro de 2026 (horário de Brasília), com Expo SDK 58.0.0:
- **11 vulnerabilidades moderadas** reportadas.
- O relatório citou `glob` e `minimatch`, transitivos do toolchain Expo/Metro.
- Nenhuma vulnerabilidade alta foi listada nesse relatório.
- A sugestão `npm audit fix --force` indicou instalação de `expo@51.0.39`, o que seria downgrade incompatível com o manifesto atual. Não executar essa correção forçada.
- O step `npm audit --audit-level=high` é informativo e configurado com `continue-on-error: true`; aprovação do pipeline não significa ausência de vulnerabilidades moderadas.

A próxima revisão deve identificar versões corrigidas compatíveis com Expo SDK 58, validar com `npm ci`, Expo Doctor e export Android, e só então atualizar o lockfile.

## Como validar localmente

```bash
# Frontend (raiz)
npm ci
npm run typecheck
npx expo config --type public
npx expo-doctor

# Backend (backend/)
npm ci
npx prisma generate
npm run lint
npm run typecheck
npm test -- --runInBand
npm run build
# migrations + seed exigem PostgreSQL descartável
```

Para os testes de carga, consulte [backend/load-tests/README.md](../backend/load-tests/README.md) e [docs/10K_READINESS_MASTER_CHECKLIST.md](10K_READINESS_MASTER_CHECKLIST.md).
