<div align="center">

<img src="assets/branding/nexus-mark.svg" alt="NEXUS Delivery — marca" width="180" />

# NEXUS Delivery

### Peça fácil. Receba rápido. 🔥

**Uma experiência de delivery com identidade própria, navegação direta e foco no cliente.**

[![Frontend checks](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/workflows/frontend-checks.yml/badge.svg)](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/workflows/frontend-checks.yml)
![React Native](https://img.shields.io/badge/React_Native-0.88.1-20232A?logo=react)
![Expo SDK](https://img.shields.io/badge/Expo_SDK-58-000020?logo=expo)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript)
![Platform](https://img.shields.io/badge/Android%20%7C%20iOS-ready%20for%20testing-FF2438)

[Explorar o código](App.tsx) · [Preparação para release](docs/RELEASE_CHECKLIST.md) · [Plano 10.000 usuários](docs/10K_READINESS_MASTER_CHECKLIST.md) · [Contrato do backend](docs/BACKEND_INTEGRATION.md) · [Contribuir](CONTRIBUTING.md)

</div>

---

## ✦ A ideia

O NEXUS Delivery está sendo construído como um aplicativo de delivery multiplataforma, com identidade visual **preta, vermelha e branca**, hierarquia visual forte e fluxos claros do catálogo ao acompanhamento do pedido.

Este repositório mantém o frontend do cliente e o backend em `backend/`. A presença de uma tela não significa que o fluxo esteja integrado ao serviço real.

## 🎨 Identidade visual

| Token | Valor | Uso |
|---|---|---|
| NEXUS Red | `#FF2438` | Ações principais, destaque e marca |
| Deep Black | `#080808` | Fundo principal |
| Graphite | `#151515` | Superfícies e cartões |
| White | `#F8F8F8` | Texto e contraste |
| Muted | `#A5A5A5` | Texto secundário |

A marca vetorial está em [`assets/branding/nexus-mark.svg`](assets/branding/nexus-mark.svg). Os assets finais de ícone e splash para as lojas ainda precisam ser exportados e configurados antes da publicação.

## 📱 Experiência do cliente

- **Descoberta:** início, ofertas, categorias, busca e filtros.
- **Restaurantes:** páginas, cardápios, detalhes de produtos e observações.
- **Personalização:** favoritos, quantidades e notas por item.
- **Carrinho:** edição e remoção de itens, subtotal, taxa e cupons demonstrativos.
- **Entrega:** endereços locais, checkout, confirmação e acompanhamento visual.
- **Relacionamento:** histórico, avaliações, perfil, preferências, notificações e ajuda.
- **Navegação:** fluxo mobile, estados vazios e feedbacks de interação.

> Os fluxos de conta, pagamento, pedidos, estoque e rastreamento no frontend ainda incluem demonstrações locais. A autenticação e as regras de negócio do backend não significam que o aplicativo já esteja conectado a elas.

## 🧰 Stack

- React Native
- Expo SDK 58
- TypeScript com modo strict
- React Native Animated
- GitHub Actions para verificação automática
- EAS Build com perfis development, preview e production
- Backend NestJS, Prisma e PostgreSQL em `backend/`

## 🌐 App web — cliente, loja e entregador

Em [`web/`](web/) o mesmo pedido passa pelo cliente, pela loja e pelo entregador. Cardápio, sacola, cozinha e corrida ficam ligados. Pagamento e GPS continuam simulados.

```bash
cd web
npm ci
npm run dev
```

O app mobile (Expo) desta raiz não muda.

## 🚀 Executar localmente

**Requisitos:** Node.js 22.13 ou superior na linha 22, 24.3 ou superior na linha 24, ou 26.0 ou superior, e npm.

```bash
git clone https://github.com/LEVIATAD21/NEXUS-Delivery.git
cd NEXUS-Delivery
npm ci
npm start
```

Escaneie o QR code com Expo Go ou execute em um simulador Android/iOS.

### Comandos úteis

```bash
npm run typecheck  # valida os tipos TypeScript
npm run check      # typecheck + validação da configuração Expo
npm run doctor     # diagnóstico de dependências e configuração
npm run android    # abre o fluxo Android
npm run ios        # abre o fluxo iOS (requer macOS/Xcode para simulador local)
```

### Builds de preview e produção

O arquivo [`eas.json`](eas.json) contém perfis de build. Depois de configurar uma conta EAS e validar o projeto:

```bash
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform android
npx eas-cli build --profile production --platform ios
```

Uma build não significa que o aplicativo está aprovado para publicação. Revise os requisitos de backend, privacidade, pagamento, assets, assinatura e testes antes de submeter às lojas.

## 🔌 Integração do backend

O contrato de integração está documentado em [`docs/BACKEND_INTEGRATION.md`](docs/BACKEND_INTEGRATION.md). Valores com prefixo `EXPO_PUBLIC_` são incorporados ao aplicativo e **não podem conter segredos**.

Princípios:
- API acessada por HTTPS; o app nunca conecta diretamente ao banco.
- Backend como fonte de verdade para preço, estoque, cupom, pedido e pagamento.
- Criação idempotente de pedidos e validação transacional de estoque.
- Autorização por recurso; clientes não acessam pedidos de outras contas.
- Pagamentos confirmados pelo servidor após validar notificações do provedor.
- Dados pessoais minimizados e tratados conforme os requisitos legais aplicáveis.

## 🛡️ Qualidade e segurança

- [CI/CD e vulnerabilidades pendentes](docs/CI-CD.md)
- [Checklist de release](docs/RELEASE_CHECKLIST.md)
- [Checklist mestre de 10.000 usuários](docs/10K_READINESS_MASTER_CHECKLIST.md)
- [Escalabilidade — medições e critérios](docs/SCALABILITY_10K.md)
- [Segurança de pagamentos e LGPD](docs/PAYMENT_SECURITY_LGPD.md)
- [Checklist de entregadores](docs/DELIVERY_BACKEND_CHECKLIST.md)
- [Orientações de contribuição](CONTRIBUTING.md)
- [Política de segurança](SECURITY.md)

## 🧩 Backend

A implementação do backend está em [`backend/README.md`](backend/README.md) (NestJS + Prisma + PostgreSQL): multi-tenant, pedidos e entregas com máquina de estados, adapter de pagamento, ledger, webhooks, estornos, repasses e conciliação.

## ⚠️ Estado atual — transparência

| Área | Situação atual |
|---|---|
| Interface e navegação | Fluxos de demonstração implementados |
| Autenticação no frontend | Ainda sem integração completa com backend |
| Persistência no frontend | Ainda usa dados demonstrativos em fluxos locais |
| Estoque e disponibilidade | Backend implementado; integração do frontend pendente |
| Pagamentos | Backend com MOCK/adapter; cobrança real e fluxo de produção pendentes |
| Rastreamento | Fluxo real de GPS/eventos ainda precisa ser concluído |
| Backend | Quality, Docker, 100 VUs e escrita com 25 VUs aprovados; diagnóstico de 1.000 VUs atingiu o pico, mas teve 1,86% de timeouts; correção de índices em validação |
| Capacidade de 10.000 usuários | Meta não certificada; staging e teste distribuído pendentes |
| App web (cliente, loja, entregador) | Demonstração em [`web/`](web/) |
| Testes físicos e submissão às lojas | Ainda necessários |

## Próximas etapas

Consulte o [checklist mestre de 10.000 usuários](docs/10K_READINESS_MASTER_CHECKLIST.md) para a sequência operacional. O projeto não deve ser considerado pronto para operação comercial até que os critérios de release, segurança, carga, recuperação e integração sejam concluídos.

---

<div align="center">

**NEXUS Delivery** · Construído para aproximar pedidos e pessoas.

<sub>Interface em português brasileiro · Valores em BRL · Identidade NEXUS</sub>

</div>
