<div align="center">

<img src="assets/branding/nexus-banner.svg" alt="NEXUS Delivery — experiência de delivery" width="100%" />

<br />

<img src="assets/branding/nexus-mark.svg" alt="NEXUS Delivery" width="104" />

# NEXUS DELIVERY

### Seu pedido. Seu ritmo. Seu NEXUS.

**Uma plataforma de delivery multiplataforma em desenvolvimento, com identidade marcante, experiência mobile-first e arquitetura preparada para evoluir.**

[![Frontend CI](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/workflows/frontend-checks.yml/badge.svg)](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/workflows/frontend-checks.yml)
[![Backend CI](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/LEVIATAD21/NEXUS-Delivery/actions/workflows/backend-ci.yml)
![Expo SDK 54](https://img.shields.io/badge/Expo-SDK%2054-111111?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-0.81-20232A?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript)
![License](https://img.shields.io/badge/License-Private-FF2438)

<br />

[Visão geral](#-visão-geral) · [Experiência](#-experiência-do-produto) · [Tecnologias](#-tecnologias) · [Executar](#-começar-aqui) · [Arquitetura](#-arquitetura) · [Segurança](#-qualidade-e-segurança)

</div>

---

## ◈ Visão geral

O **NEXUS Delivery** é um projeto de plataforma de delivery pensado para conectar clientes, restaurantes e entregadores em uma experiência digital simples, rápida e consistente.

A proposta combina uma interface mobile-first com uma base técnica organizada para evoluir por etapas: experiência do cliente, serviços de backend, integrações, operação e segurança.

> **Status transparente:** o projeto está em desenvolvimento. Telas e fluxos demonstrativos não representam, por si só, serviços operacionais, pagamentos reais ou disponibilidade comercial.

## ✦ Experiência do produto

<div align="center">

| Descobrir | Escolher | Acompanhar |
|:---:|:---:|:---:|
| Catálogo, categorias e ofertas | Cardápios, detalhes e carrinho | Confirmação e acompanhamento visual |

</div>

### Jornada do cliente

- **Descoberta:** início, busca, categorias, ofertas e filtros.
- **Restaurantes:** páginas, cardápios, produtos e observações.
- **Personalização:** favoritos, quantidades e notas por item.
- **Carrinho:** edição de itens, subtotal, taxas e cupons demonstrativos.
- **Checkout:** endereço, modalidade de entrega e confirmação demonstrativa.
- **Relacionamento:** histórico, avaliações, perfil, notificações e ajuda.

### Princípios de interface

- Identidade visual escura com vermelho de destaque e alto contraste.
- Hierarquia clara, navegação objetiva e componentes reutilizáveis.
- Feedback visual para ações, estados vazios, carregamento e erros.
- Animações devem ser funcionais, curtas e respeitar desempenho e acessibilidade.
- Experiência consistente em diferentes dimensões de tela.

## 🎨 Sistema visual NEXUS

| Token | Valor | Aplicação |
|---|---|---|
| NEXUS Red | `#FF2438` | Ações principais e destaques |
| Deep Black | `#080808` | Fundo principal |
| Graphite | `#151515` | Superfícies e cartões |
| White | `#F8F8F8` | Texto principal |
| Muted | `#A5A5A5` | Texto secundário |

A identidade e suas regras de aplicação estão documentadas em **[Brand Guide](docs/BRAND_GUIDE.md)**. Os arquivos vetoriais ficam em [assets/branding](assets/branding/).

## 🧱 Tecnologias

### Aplicativo
- React Native
- Expo SDK 54
- TypeScript em modo strict
- React Native Animated
- EAS Build

### Backend
- NestJS 11
- Prisma 6
- PostgreSQL 16
- Docker Compose

### Engenharia e qualidade
- GitHub Actions
- Testes automatizados
- Lint e verificação de tipos
- Documentação de integração e segurança

## 🗂️ Organização do repositório

| Caminho | Responsabilidade |
|---|---|
| `src/` e arquivos do app | Interface e experiência mobile |
| `assets/branding/` | Marca e recursos visuais |
| `backend/` | API, regras de negócio e persistência |
| `docs/` | Arquitetura, integração, release e padrões |
| `.github/workflows/` | Automação de CI/CD |

Consulte os próprios diretórios para conhecer a estrutura atual e seus módulos.

## 🚀 Começar aqui

### Requisitos

- Node.js 20 ou superior
- npm
- Git
- Expo Go ou emulador Android/iOS

### Instalação

```bash
git clone https://github.com/LEVIATAD21/NEXUS-Delivery.git
cd NEXUS-Delivery
npm ci
npm start
```

### Comandos úteis

```bash
npm run typecheck  # valida os tipos TypeScript
npm run check      # typecheck + validação da configuração Expo
npm run doctor     # diagnóstico de dependências e configuração
npm run android    # inicia o fluxo Android
npm run ios        # inicia o fluxo iOS (macOS/Xcode para simulador local)
```

### Builds

Depois de configurar o EAS e revisar as variáveis necessárias:

```bash
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform android
npx eas-cli build --profile production --platform ios
```

Uma build concluída não significa que o produto está pronto para publicação. Revise os requisitos de backend, privacidade, pagamentos, assets, assinatura e testes antes de qualquer release.

## 🔌 Integração com backend

A especificação de integração do aplicativo está em **[docs/BACKEND_INTEGRATION.md](docs/BACKEND_INTEGRATION.md)**.

O backend NestJS + Prisma + PostgreSQL está organizado em **[backend/](backend/README.md)**. Consulte a documentação do próprio backend para configuração, execução, contratos e ambiente local.

Princípios de integração:

1. O aplicativo conversa com a API por HTTPS; nunca acessa o banco diretamente.
2. Preços, estoque, cupons, pedidos e pagamentos devem ser validados no servidor.
3. Operações críticas precisam de idempotência e consistência transacional.
4. A autorização deve ser verificada por recurso e por usuário.
5. Segredos não podem ser incluídos no bundle do aplicativo nem em variáveis `EXPO_PUBLIC_*`.
6. Webhooks de pagamento precisam de validação de autenticidade e proteção contra repetição.

## 🛡️ Qualidade, CI/CD e segurança

- [CI/CD e vulnerabilidades conhecidas](docs/CI-CD.md)
- [Checklist de release](docs/RELEASE_CHECKLIST.md)
- [Política de segurança](SECURITY.md)
- [Guia de contribuição](CONTRIBUTING.md)
- [Contrato de integração](docs/BACKEND_INTEGRATION.md)

Relatos de vulnerabilidade devem seguir a política de segurança do repositório. Não publique credenciais, tokens, dados pessoais ou detalhes exploráveis em issues públicas.

## 📍 Estado do projeto

| Área | Estado |
|---|---|
| Interface mobile | Fluxos de demonstração em desenvolvimento |
| Autenticação real | Pendente de integração e validação |
| Persistência do aplicativo | Pendente de integração |
| Catálogo e estoque reais | Dependem da API |
| Pagamentos reais | Não habilitados para operação |
| Rastreamento GPS | Não implementado como serviço operacional |
| Backend | Código presente; consulte CI/CD e documentação para o estado de homologação |
| Painel administrativo | Fora do escopo do aplicativo cliente |
| Publicação nas lojas | Depende de testes, revisão e configuração de release |

## 🧭 Próximos marcos

- [ ] Validar a experiência em dispositivos Android e iOS reais.
- [ ] Finalizar ícones, splash screen e assets de publicação.
- [ ] Integrar a API de homologação com estados de loading, erro, retry e offline.
- [ ] Implementar e testar autenticação e persistência reais.
- [ ] Cobrir fluxos críticos com testes automatizados.
- [ ] Validar pagamentos, notificações e rastreamento com provedores reais.
- [ ] Concluir revisão de acessibilidade, privacidade e segurança.
- [ ] Executar checklist completo antes de qualquer publicação.

---

<div align="center">

<img src="assets/branding/nexus-mark.svg" alt="" width="48" />

**NEXUS DELIVERY**

*Tecnologia que aproxima pedidos, negócios e pessoas.*

<sub>Desenvolvido com foco em experiência, engenharia e evolução responsável.</sub>

</div>
