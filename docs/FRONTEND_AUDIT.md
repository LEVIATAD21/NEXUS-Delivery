# NEXUS Delivery — auditoria técnica do frontend

Data: 30/10/2026  
Branch de trabalho: `hardening/frontend-audit-2026-10`  
Escopo: revisão estática do frontend atual. Não equivale a pentest, teste em dispositivo ou homologação de backend.

## Estado encontrado na revisão

O aplicativo é um protótipo React Native/Expo. O próprio código informa que autenticação, pagamentos, pedidos e dados são demonstrativos. Não deve ser apresentado como serviço operacional enquanto os serviços reais não existirem.

### Achados corrigidos nesta branch
- **Carrinho entre restaurantes:** o estado global permitia acumular itens sem identificar a loja de origem. Agora cada produto possui restaurante associado, o catálogo de cada loja filtra apenas seus próprios produtos, e o carrinho solicita confirmação antes de substituir itens de outro restaurante.
- **Taxa de entrega:** era calculada usando o restaurante atualmente selecionado, não necessariamente o restaurante que originou os itens do carrinho. Agora é derivada da loja associada ao carrinho.
- **Alteração de quantidade:** a função identificava itens apenas pelo ID do produto; duas linhas do mesmo produto com observações diferentes podiam ser alteradas juntas. Agora considera também a observação.
- **Cálculo monetário:** subtotal, desconto, taxa e total passaram a ser calculados em centavos inteiros para evitar acumulação de erros de ponto flutuante.
- **Ordenação por rapidez:** a opção existia na interface, mas não ordenava resultados. Agora usa o primeiro número da estimativa de minutos como critério aproximado.
- **Entrada do aplicativo:** o botão “Começar agora” leva ao cadastro em vez de abrir diretamente a área principal sem passar pela tela de conta.
- **Cadastro demonstrativo:** adicionadas confirmação de senha, validação de e-mail/telefone e aceite visual dos termos e da política. O aceite não é persistido nem constitui consentimento de produção.
- **Google:** incluído botão explicitamente identificado como “em breve”; não simula login Google nem cria sessão.

## Achados que permanecem abertos

| Prioridade | Achado | Requisito para fechar |
|---|---|---|
| Crítica para produção | Login/cadastro ainda são demonstrações locais | API de autenticação, sessão segura, recuperação, autorização e testes |
| Alta | Google Sign-In não está integrado | OAuth configurado com Client IDs e redirect URIs por ambiente; validação de token no backend |
| Alta | Cadastro ainda não tem aceite formal de termos e política com versão/data | Consentimento registrável, política publicada e fluxo de revogação quando aplicável |
| Alta | Pedido e pagamento são simulados | Cotação e criação de pedido no servidor, idempotência, gateway e webhook verificado |
| Alta | Catálogo e preços são dados estáticos | API, disponibilidade e preços confirmados no servidor |
| Alta | Dados do perfil, endereços e favoritos ficam em memória | Persistência no backend e tratamento de cache local |
| Alta | Documentos do entregador não são enviados nem verificados | Upload seguro, acesso restrito, retenção definida e revisão operacional |
| Alta | Falta teste automatizado de fluxos de carrinho, checkout e sessão | Suíte de testes unitários e integração |
| Média | O app está concentrado em um App.tsx extenso | Extrair telas, componentes, tipos e serviços gradualmente sem reescrever tudo de uma vez |
| Média | Falta estados consistentes de loading/offline/erro em todos os fluxos | Padronizar estados e testes de rede |
| Média | Imagens remotas dependem de terceiros | Assets licenciados, otimizados, cache e fallback |
| Média | Acessibilidade e usabilidade ainda não foram validadas | VoiceOver/TalkBack, contraste, escala de fonte e áreas de toque |
| Média | Ausência de observabilidade operacional | Logs sem dados sensíveis, crash reporting, métricas e alertas |

## Verificação de dependências observada

O workflow anterior, executado no commit base em 21/10/2026, concluiu a instalação e falhou em `npm audit --audit-level=high`: reportou 35 vulnerabilidades (12 moderadas e 23 altas). O TypeScript e as etapas Expo foram ignorados porque o workflow parava na auditoria. A correção nesta branch reorganiza as etapas para executar TypeScript e diagnósticos Expo antes da auditoria, sem ignorar nem rebaixar a severidade do gate. As dependências vulneráveis ainda precisam ser atualizadas de forma compatível; não usar `npm audit fix --force` sem revisar o impacto, pois o próprio relatório sugeriu downgrade incompatível do Expo.

A tentativa de trocar `npm install` por `npm ci` identificou que o lockfile versionado não contém `expo-image-picker@17.0.11` e `expo-image-loader@6.0.0`, exigidos pelo `package.json`. A alteração para `npm ci` foi revertida para não bloquear a verificação atual. A pendência permanece: executar `npm install` localmente, revisar o diff de `package-lock.json` e versionar o lockfile atualizado; depois trocar o workflow para `npm ci`.

## Plano de validação

1. Instalação reproduzível com lockfile e Node compatível.
2. TypeScript e configuração Expo.
3. Auditoria de dependências e atualização segura.
4. Testes unitários de dinheiro, carrinho, cupons e ordenação.
5. Testes de navegação, formulários e acessibilidade.
6. Testes em Android físico e, quando disponível, iOS físico.
7. Testes de rede lenta, offline, timeout, repetição e retorno de background.
8. Homologação integrada com API de staging.
9. Revisão de segurança e privacidade antes de qualquer publicação.

## Limitações desta entrega

As correções desta branch são melhorias de frontend e não criam autenticação, pagamento, pedido, logística ou proteção de dados no servidor. Os botões e fluxos demonstrativos precisam continuar claramente identificados como demonstração até que sejam conectados e testados contra serviços reais.


## Correções adicionais nesta revisão

- Bloqueio de adição ao carrinho quando a loja está fechada ou não pode ser identificada.
- Quantidade adicionada ao carrinho normalizada para inteiro positivo.
- Validação de rua/número e bairro/cidade antes de salvar um endereço.
- Revalidação de loja e endereço antes de concluir o checkout demonstrativo.
- Campos de formulário com rótulo de acessibilidade e botões principais com papel, nome e estado acessível.
- Dependências alinhadas ao Expo SDK 54: `expo-font ~14.0.12` declarado diretamente e React Native atualizado para `0.81.5`.

## Pendências de validação

O lockfile precisa ser regenerado com `npm install` após a atualização de `package.json`; a pipeline usa `npm install` temporariamente para resolver a árvore compatível. Após executar localmente e revisar o diff, versionar o `package-lock.json` atualizado e então trocar a instalação da pipeline para `npm ci`. O resultado do Expo Doctor e do npm audit deve ser conferido no novo workflow; não declarar aprovação antes de ambos passarem.


## Revisão das vulnerabilidades transitivas (30/10/2026)

O primeiro workflow com dependências alinhadas passou em TypeScript, Expo config, `expo install --check` e Expo Doctor (18/18). O `npm audit` ainda bloqueou a pipeline por dependências transitivas do toolchain Expo.

Overrides explícitos foram adicionados para versões corrigidas/atuais de `postcss`, `node-forge` e `image-size`. A vulnerabilidade de `deepmerge` (GHSA-gcqx-w48m-w2h4) permanece sem versão corrigida publicada na base consultada; não fazer downgrade do Expo nem fingir que o alerta desapareceu. A decisão correta é manter o alerta visível, avaliar exposição real (dependência de build) e acompanhar correção upstream.

Referências de advisories e versões:
- https://github.com/advisories/GHSA-gcqx-w48m-w2h4
- https://github.com/advisories/GHSA-86w9-cpqp-85rv
- https://www.npmjs.com/package/postcss
- https://www.npmjs.com/package/image-size
