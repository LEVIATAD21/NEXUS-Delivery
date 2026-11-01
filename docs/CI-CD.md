# CI/CD — NEXUS Delivery

Este documento descreve o funcionamento dos workflows, os problemas de CI/CD
identificados em novembro de 2026, as correções aplicadas e as pendências
conhecidas. Foi atualizado apenas com resultados verificados por execução local
dos comandos.

## Workflows

| Workflow | Arquivo | Gatilho | Etapas |
|---|---|---|---|
| Frontend checks | `.github/workflows/frontend-checks.yml` | push/PR em `main` | `npm ci` → auditoria de dependências → `tsc --noEmit` → `expo config` → `expo-doctor` |
| backend-ci | `.github/workflows/backend-ci.yml` | push/PR alterando `backend/**` ou o próprio workflow | `npm ci` → `prisma generate` → `migrate deploy` → lint → typecheck → testes → build → seed (smoke) → build da imagem Docker |

O job `docker` do backend depende de `quality` (`needs: quality`): quando o
quality falha, o job Docker é **ignorado pelo GitHub Actions** — não é uma
falha do Dockerfile em si.

Variáveis de ambiente do `quality` (nenhuma é segredo de produção):
`DATABASE_URL` (Postgres 16 do serviço do CI), `JWT_SECRET` (dummy),
`PAYMENT_PROVIDER=MOCK`, `MOCK_WEBHOOK_TOKEN` (dummy) e `SEED_PASSWORD`
(valor exclusivo de teste — ver item 7).

## Problemas encontrados e correções

### 1. Frontend — `npm ci` impossível (lock file dessincronizado)

O `package-lock.json` da raiz foi gerado antes de `expo-image-picker` ser
adicionado ao `package.json`, então `npm ci` falhava com `EUSAGE` (faltava
`expo-image-picker@17.0.11` no lock). O workflow usava `npm install` (não
reproduzível) para contornar isso silenciosamente.

**Correção:** lock file regenerado para refletir o `package.json` (+22 linhas,
apenas a dependência que faltava) e o workflow trocado para `npm ci`.

### 2. Frontend — `tsc --noEmit` compilava o backend (811 erros)

O `tsconfig.json` da raiz estende `expo/tsconfig.base`, que não define
`exclude`. Sem um `exclude` próprio, o TypeScript varria **todos** os arquivos
do repositório, incluindo `backend/**` — que usa decorators NestJS e possui
tsconfig próprio (`experimentalDecorators`, `emitDecoratorMetadata`). Resultado:
811 erros falsos no typecheck do frontend, todos vindos de `backend/`
(verificado: zero erros em `App.tsx`/arquivos do app).

**Correção:** `tsconfig.json` da raiz agora exclui `backend/` (e os demais
diretórios já tratados pela base do Expo). Nenhum erro de compilação do
frontend foi ocultado — o backend continua com seu próprio `npm run typecheck`.

### 3. Frontend — Expo Doctor com 3 falhas

- **Peer dep faltante:** `@expo/vector-icons` exige `expo-font`, que não estava
  declarada. O npm havia instalado `expo-font@58.0.8` (versão de um SDK futuro)
  no topo da árvore, duplicando com o `expo-font@14.0.12` usado pelo Expo 54.
- **Módulo nativo duplicado:** duas versões de `expo-font` instaladas.
- **Patch incompatível:** `react-native@0.81.4` contra o esperado pelo SDK 54
  (`0.81.5`).

**Correção:** `expo-font@~14.0.12` declarada explicitamente (deduplicada para a
versão do SDK 54) e `react-native` movida para `0.81.5` — patch dentro da mesma
linha 0.81/SDK 54, **sem atualização de Expo SDK**. `expo` permanece em
`54.0.37`. Resultado: 18/18 checks do expo-doctor.

### 4. Backend — `npm ci` falhava no CI (npm 10 vs npm 11)

O `backend/package-lock.json` havia sido gerado com **npm 11**, que grava
`webpack@5.112.2` como instalação de peer no topo da árvore. O npm 10 —
embutido no Node 22 usado pelo CI — rejeita esse layout:

```
npm error `npm ci` can only install packages when your package.json and
package-lock.json are in sync. Missing: webpack@5.112.2 from lock file
```

Como `npm ci` é a primeira etapa do job `quality`, **todo o job falhava antes
dos testes**, e o job `docker` era ignorado por depender dele.

**Correção:** lock regenerado com npm 10 (+43 linhas, apenas a entrada aninhada
`@nestjs/cli/node_modules/webpack/node_modules/webpack` que o npm 10 exige).
Validado com `npm ci` em **ambas** as versões (10 e 11), em diretório limpo.

### 5. Backend — configuração depreciada do ts-jest

O Jest estava configurado com `isolatedModules: true` dentro das opções do
`ts-jest` (opção depreciada, removida no ts-jest v30), gerando warning a cada
execução.

**Correção:** `isolatedModules` movido para `compilerOptions` do
`backend/tsconfig.json`, forma suportada. Typecheck, testes e build revalidados.

### 6. Docker — ignorado por cascata

O Dockerfile e o `docker-compose.yml` foram revisados e **não contêm falhas
impeditivas** (verificado por simulação offline dos estágios `deps`, `build` e
`runtime`, já que o ambiente desta revisão não possui Docker):

- `npm ci` do estágio `deps` funciona sem `schema.prisma` no contexto (o
  `.dockerignore` já exclui `node_modules`, `dist`, `.env`); a geração do
  Prisma Client ocorre no estágio `build`, onde o schema está presente.
- `npx prisma generate && npm run build` produz `dist/main.js` válido.
- O boot do estágio `runtime` inicializa todos os módulos, mapeia as rotas e
  conecta no banco via `PrismaService.onModuleInit` (falhou na simulação
  apenas pela ausência do servidor Postgres, como esperado).
- A migração `20261031000000_init` está 100% em sincronia com
  `prisma/schema.prisma` (DDL gerado pelo Prisma idêntico ao arquivo).

O job Docker passará a rodar assim que o `quality` ficar verde, sem alterações
no Dockerfile.

### 7. Backend — senha padrão do seed eliminada

O `prisma/seed.ts` usava `process.env.SEED_PASSWORD ?? 'SenhaForte123'`:
sem a variável definida, o seed criava contas com uma senha previsível
(em qualquer ambiente, inclusive produção).

**Correção:** o fallback foi removido. Agora o seed **exige** `SEED_PASSWORD`
explícita e, quando `NODE_ENV=production`, exige no mínimo 16 caracteres —
recusando a execução caso contrário (a antiga `SenhaForte123`, com 13
caracteres, é rejeitada automaticamente em produção). O CI passou a fornecer
`SEED_PASSWORD` de teste e o `docker-compose.yml` a de desenvolvimento.

Validado localmente: sem variável → exit 1 com mensagem clara; produção +
senha fraca → exit 1; senha forte → segue até a conexão com o banco.

> **Nota histórica:** a exigência de 16 caracteres em produção citada acima
> foi o primeiro passo e foi **substituída** pelo bloqueio total descrito no
> item 8 — uma senha forte não evita a criação de contas de demonstração
> em ambiente real.

### 8. Backend — seed sem senha em logs e bloqueado em produção

Duas correções de segurança subsequentes no `prisma/seed.ts`:

**a) Senha em texto puro nos logs (commit `705c51d`).** O JSON final do
seed imprimia `credenciais.senha` com o valor de `SEED_PASSWORD`, expondo a
senha em logs de CI e consoles de desenvolvimento. O campo foi substituído
por `senhaConfigurada: true`, preservando e-mails e IDs de demonstração.
Verificado por varredura em `src/` e `prisma/` que **nenhum outro log** do
backend imprime a senha ou o `SEED_PASSWORD` em texto puro (o hash bcrypt
persistido no banco não é logado; a mensagem de erro de produção imprimia
apenas o comprimento, nunca o valor).

**b) Bloqueio total em produção.** A regra anterior (mínimo de 16
caracteres) ainda permitia rodar o seed em produção com senha forte — mas o
seed é **demonstrativo**: cria planos, restaurante, cliente, endereço e
entregador de teste usando o mesmo hash para todos. Essas contas não podem
existir em ambiente real por nenhuma configuração de senha. Agora, com
`NODE_ENV=production`, o seed recusa a execução integralmente (exit 1 com
mensagem explícita), independentemente de `SEED_PASSWORD`.

Comportamento validado localmente:

| Cenário | Resultado |
|---|---|
| `NODE_ENV=production` (com ou sem senha forte) | exit 1 — "Seed recusado em produção" |
| Desenvolvimento sem `SEED_PASSWORD` | exit 1 — exige variável explícita |
| Desenvolvimento (`docker-compose`) com senha | executa normalmente |
| Teste/CI com `SEED_PASSWORD` de teste | executa normalmente |

> **Atenção para o futuro:** em produção, a carga inicial de dados (ex.:
> planos Starter/Pro) deverá usar um mecanismo próprio e não-demo — este
> seed não é mais um caminho válido para isso.

## Pendências abertas

1. **Vulnerabilidades transitivas do Expo (30, sendo 3 high)** — bloqueadas
   pela atualização do Expo SDK (tarefa separada). A auditoria permanece
   visível nos logs com `continue-on-error`; **remover a exceção após o
   upgrade para SDK ≥ 58**.
2. ~~Senha padrão do seed~~ — **resolvida**: default eliminado (item 7),
   senha removida dos logs e produção bloqueada (item 8).
3. **Confirmação da execução dos workflows no GitHub Actions** — o
   `docker build`, a inicialização dos containers, a conexão com o
   PostgreSQL e a aplicação de migrações ainda precisam ser confirmados pelo
   job `docker` do `backend-ci` (esta revisão foi feita sem Docker
   disponível; os estágios foram simulados). Os status checks dos commits
   ainda não puderam ser verificados de fora do repositório (repo privado,
   sem token nesta revisão). CI verde local **não** substitui essa
   validação — confirmar na aba Actions do GitHub.

## Vulnerabilidades pendentes (frontend)

`npm audit` na raiz: **30 vulnerabilidades (1 low, 26 moderate, 3 high)**.
Todas são transitivas do toolchain do Expo SDK 54 e **nenhuma pode ser corrigida
com segurança nesta tarefa**: as correções existentes exigem
`npm audit fix --force`, que instalaria `expo@58` — atualização de SDK tratada
em tarefa separada.

| Severidade | Pacote | Contexto |
|---|---|---|
| high | `postcss` (≤8.5.22) | via `@expo/metro-config` (ferramenta de build, não vai para o bundle do app) |
| high | `node-forge` (≤1.4.0) | via toolchain do Expo (TLS/assinatura) |
| high | `image-size` (0.6.3–2.0.2) | via toolchain do Expo (processamento de assets) |
| moderate | `uuid`, `deepmerge`, `glob`, `minimatch` etc. | via `@expo/cli`, `xcode` e demais pacotes do SDK 54 |

Por isso a etapa `Dependency security audit` do workflow de frontend roda com
`continue-on-error: true`: ela continua **visível no log** como sinalização,
mas não bloqueia o pipeline por vulnerabilidades que só a atualização de SDK
resolve. **Remova `continue-on-error` após a atualização para o Expo SDK ≥ 58.**

Não foram introduzidos `overrides`, downgrades de versão principal nem
`npm audit fix --force`.

## Restrição importante: versão do npm

Os dois `package-lock.json` (raiz e `backend/`) estão sincronizados e
validados para **npm 10 e npm 11**. Ao atualizar dependências:

1. Prefira `npm ci` para instalações (reproduzibilidade).
2. Se regenerar um lock com uma versão mais nova do npm, valide com a versão
   do CI (npm do Node 22) antes de commitar:
   `npx -y npm@10 ci` em `backend/` e na raiz.
3. **Não** troque `npm ci` por `npm install` no workflow para "consertar" CI
   quebrado — isso mascara dessincronizações de lock como a descrita no item 1.

## Como validar localmente (equivalente ao CI)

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
# migrações + seed exigem PostgreSQL (ver backend/README.md)
```
