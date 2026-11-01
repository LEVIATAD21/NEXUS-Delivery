<div align="center">

<img src="assets/branding/nexus-mark.svg" alt="NEXUS Delivery — marca" width="180" />

# NEXUS Delivery

### Peça fácil. Receba rápido. 🔥

**Uma experiência de delivery com identidade própria, navegação direta e foco no cliente.**

[![Frontend checks](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/workflows/frontend-checks.yml/badge.svg)](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/workflows/frontend-checks.yml)
![React Native](https://img.shields.io/badge/React_Native-0.81-20232A?logo=react)
![Expo SDK](https://img.shields.io/badge/Expo_SDK-54-000020?logo=expo)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript)
![Platform](https://img.shields.io/badge/Android%20%7C%20iOS-ready%20for%20testing-FF2438)

[Explorar o código](App.tsx) · [Preparação para release](docs/RELEASE_CHECKLIST.md) · [Contrato do backend](docs/BACKEND_INTEGRATION.md) · [Contribuir](CONTRIBUTING.md)

</div>

---

## ✦ A ideia

O NEXUS Delivery está sendo construído como um aplicativo de delivery multiplataforma, com identidade visual **preta, vermelha e branca**, hierarquia visual forte e fluxos claros do catálogo ao acompanhamento do pedido.

Este repositório é dedicado ao **frontend do cliente**. O backend será conectado separadamente, sem acoplar a interface a um banco de dados ou a credenciais privadas.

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

> Os fluxos de conta, pagamento, pedidos, estoque e rastreamento ainda usam demonstrações locais. A presença de uma tela não significa que o serviço de backend já exista.

## 🧰 Stack

- React Native
- Expo SDK 54
- TypeScript com modo `strict`
- React Native Animated
- GitHub Actions para verificação automática
- EAS Build com perfis de development, preview e production

## 🚀 Executar localmente

**Requisitos:** Node.js 20 ou superior e npm.

```bash
git clone https://github.com/LEVIATAD21/NEXUS-Delivery.git
cd NEXUS-Delivery
npm install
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

## 🔌 Preparado para receber o backend

O contrato de integração está documentado em [`docs/BACKEND_INTEGRATION.md`](docs/BACKEND_INTEGRATION.md). Ele descreve recursos sugeridos para sessão, perfil, endereços, catálogo, favoritos, cotações, pedidos, pagamentos, avaliações, suporte e notificações.

Para iniciar a configuração local, use [`.env.example`](.env.example) como referência. Valores com prefixo `EXPO_PUBLIC_` são incorporados ao aplicativo e **não podem conter segredos**.

Princípios importantes:
- API acessada por HTTPS; o app nunca conecta diretamente ao banco.
- Backend como fonte de verdade para preço, estoque, cupom, pedido e pagamento.
- Criação idempotente de pedidos e validação transacional de estoque.
- Autorização por recurso; clientes não acessam pedidos de outras contas.
- Pagamentos confirmados pelo servidor após validar notificações do provedor.
- Dados pessoais minimizados e tratados conforme os requisitos legais aplicáveis.

## 🛡️ Qualidade e segurança

- [CI/CD e vulnerabilidades pendentes](docs/CI-CD.md)
- [Checklist de release](docs/RELEASE_CHECKLIST.md)
- [Orientações de contribuição](CONTRIBUTING.md)
- [Relatar bug](.github/ISSUE_TEMPLATE/bug_report.md)
- [Sugerir melhoria](.github/ISSUE_TEMPLATE/feature_request.md)
- [Política de segurança](SECURITY.md)

## 🧩 Backend

A especificação técnica do backend está implementada em [`backend/`](backend/README.md)
(NestJS + Prisma + PostgreSQL): multi-tenant, pedidos e entregas com máquina de estados,
pagamentos com adapter de gateway, ledger de partida dobrada, webhooks idempotentes,
estornos, repasses e conciliação. Consulte o README do backend para rodar com Docker
Compose, credenciais de seed e contratos da API (`/api/docs`).

## ⚠️ Estado atual — transparência

O projeto é um **frontend em desenvolvimento**, não uma versão pronta para operação comercial.

| Área | Situação atual |
|---|---|
| Interface e navegação | Fluxos de demonstração implementados |
| Autenticação | Sem autenticação real |
| Persistência | Sem conta/banco persistente |
| Estoque e disponibilidade | Dados demonstrativos |
| Pagamentos | Sem cobrança real ou QR Pix válido |
| Rastreamento | Sem GPS ou eventos reais |
| Backend | Implementado em `backend/` (homologação com provider MOCK/Asaas sandbox) |
| Painel administrativo web | Fora deste repositório |
| Testes físicos e submissão às lojas | Ainda necessários |

## 🗺️ Próximas etapas

- [ ] Revisar visual e comportamento em aparelhos Android/iOS.
- [ ] Finalizar e configurar ícones, splash screen e assets licenciados.
- [ ] Separar componentes, tipos, dados mockados e camada de serviços à medida que a integração evoluir.
- [ ] Integrar API de homologação (`EXPO_PUBLIC_API_URL`) e implementar loading, erro, retry e offline.
- [ ] Adicionar testes de unidade, integração e fluxos críticos.
- [ ] Integrar pagamento, notificações e tracking reais com validação de servidor.
- [ ] Concluir revisão de acessibilidade, privacidade e segurança.
- [ ] Gerar builds assinadas e concluir checklist das lojas.

---

<div align="center">

**NEXUS Delivery** · Construído para aproximar pedidos e pessoas.

<sub>Interface em português brasileiro · Valores em BRL · Identidade NEXUS</sub>

</div>
