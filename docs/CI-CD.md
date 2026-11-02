# CI/CD — NEXUS Delivery

Este documento descreve os workflows, correções históricas e estado de validação observado no GitHub Actions.

## Workflows

| Workflow | Arquivo | Gatilho | Etapas |
|---|---|---|---|
| Frontend checks | `.github/workflows/frontend-checks.yml` | push/PR em `main` | `npm ci` → auditoria de dependências → `tsc --noEmit` → `expo config` → `expo-doctor` |
| backend-ci | `.github/workflows/backend-ci.yml` | push/PR alterando `backend/**` ou o próprio workflow | `npm ci` → `prisma generate` → `migrate deploy` → lint → typecheck → testes → build → seed → Docker build → testes k6 isolados |

O job `docker` depende de `quality`. Se quality falhar, o Docker job será ignorado. O job `loadtest-smoke` executa em ambiente Compose descartável com PostgreSQL e backend isolados.

## Última execução confirmada — 2 de novembro de 2026

Commit: `67f17bda2025090cf863b99704f3e0ffdd9487fa`.

- [x] Frontend checks: sucesso — [run 41506231609](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41506231609).
- [x] Backend quality: sucesso — dependências, Prisma Client, migrations, lint, TypeScript, testes unitários, build e seed.
- [x] Docker build: sucesso.
- [x] Ambiente k6 isolado: API e PostgreSQL iniciaram e health check passou.
- [x] Smoke test autenticado: sucesso.
- [x] Escrita concorrente com 25 VUs: sucesso — 547 iterações, 1.770 requisições, zero falhas HTTP e checks 100%.
- [ ] Baseline autenticado de 100 VUs: falhou por login P95 de ~5.448 ms, acima do threshold de 5.000 ms.
- [ ] Diagnóstico single-host até 1.000 VUs: abortado com ~200 VUs ativos e ~5,08% de falhas HTTP.
- [ ] Teste distribuído de 10.000 VUs: não configurado; staging e geradores independentes ainda não existem neste repositório.

**Run de referência:** [backend-ci 41506231664](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/runs/41506231664).

A execução do workflow terminou com falha porque o job de carga não atingiu os thresholds. Isso não invalida as etapas quality e docker, que concluíram com sucesso. Também não permite declarar capacidade de 1.000 ou 10.000 usuários.

## Variáveis do quality

Nenhuma das variáveis abaixo é segredo de produção:
`DATABASE_URL` (Postgres 16 do CI), `JWT_SECRET` (dummy), `PAYMENT_PROVIDER=MOCK`, `MOCK_WEBHOOK_TOKEN` (dummy) e `SEED_PASSWORD` (exclusivo de teste).

## Problemas encontrados e correções

### 1. Frontend — npm ci e lockfile

O lockfile raiz foi sincronizado com o `package.json` e o workflow utiliza `npm ci` para instalação reproduzível.

### 2. Frontend — TypeScript compilava arquivos do backend

O tsconfig da raiz foi configurado para excluir `backend/` e manter a verificação do backend em seu próprio tsconfig.

### 3. Frontend — Expo Doctor

Foram corrigidas dependências de `expo-font` e a versão de patch do React Native compatível com Expo SDK 54. O histórico de validação reporta 18/18 checks do Expo Doctor.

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
2. **Falhas HTTP no diagnóstico de carga:** investigar o ponto de degradação; o teste chegou a aproximadamente 200 VUs ativos e foi interrompido quando a taxa de erro chegou a ~5,08%.
3. **Rate limiting distribuído:** o guard atual usa memória local e não compartilha contadores entre réplicas.
4. **Staging:** configurar ambiente real de homologação com API, banco e serviços isolados.
5. **Carga distribuída:** configurar geradores k6 independentes e consolidar métricas de todas as máquinas.
6. **Vulnerabilidades do Expo SDK 54:** auditoria anterior identificou 30 vulnerabilidades transitivas (1 low, 26 moderate e 3 high); revisar e corrigir sem aplicar atualização forçada incompatível.
7. **Observabilidade:** preservar métricas e relatórios de cada execução e ampliar alertas.
8. **Alta disponibilidade:** múltiplas réplicas, failover, backup e recuperação ainda precisam de teste.

## Vulnerabilidades pendentes do frontend

A auditoria anterior reportou 30 vulnerabilidades transitivas (1 low, 26 moderate e 3 high), associadas ao toolchain do Expo SDK 54. A etapa aparece nos logs, mas possui exceção de continuidade enquanto a atualização de SDK é tratada separadamente.

| Severidade | Pacote | Contexto registrado |
|---|---|---|
| high | `postcss` | via `@expo/metro-config` |
| high | `node-forge` | toolchain Expo |
| high | `image-size` | processamento de assets |
| moderate | `uuid`, `deepmerge`, `glob`, `minimatch` etc. | dependências transitivas Expo |

Não executar `npm audit fix --force` sem revisão do impacto na versão do Expo SDK.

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
