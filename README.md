# NEXUS Delivery

Aplicativo de delivery multiplataforma com identidade visual preta, vermelha e branca, feito com React Native, Expo SDK 54 e TypeScript. O escopo deste repositório é **somente o frontend do aplicativo do cliente**; o backend será integrado separadamente.

## Stack e execução

- React Native + Expo SDK 54
- TypeScript em modo strict
- Expo Application Services (EAS) com perfis de desenvolvimento, preview e produção
- Dados locais/de demonstração até a integração com a API

Requisitos: Node.js 20+ e npm.

```bash
npm install
npx expo start
```

Escaneie o QR code com Expo Go ou abra um simulador Android/iOS. O projeto ainda não deve ser enviado às lojas: siga o checklist de release antes de distribuir uma build de produção.

## Fluxos de frontend implementados

- Boas-vindas, entrar, criar conta e recuperar acesso (demonstrativos)
- Início com destaques, categorias, ofertas e restaurantes
- Busca de restaurantes e pratos, filtros, ordenação e filtro de abertos
- Página de restaurante, cardápio, detalhe do produto, quantidade e observações
- Favoritos de restaurantes e pratos
- Carrinho, edição de quantidades, remoção, subtotal, taxa e cupons demonstrativos
- Cadastro e seleção local de endereços
- Checkout com seleção de Pix, cartão ou dinheiro (demonstrativo)
- Confirmação e acompanhamento visual do pedido
- Histórico/detalhes do pedido e avaliação
- Perfil, edição de dados, preferências, notificações, ajuda e FAQ

## Preparação para produção

- `eas.json`: perfis de build development, preview e production.
- `.env.example`: ponto de partida para configurar a URL pública da API.
- `docs/BACKEND_INTEGRATION.md`: recursos de API sugeridos, contratos e regras de segurança para integração.
- `docs/RELEASE_CHECKLIST.md`: lista de verificação para QA, segurança, privacidade e publicação.
- GitHub Actions: verificação automática de TypeScript e configuração Expo.

## Limites atuais — leia antes de usar

**Este frontend ainda é um protótipo funcional, não um aplicativo pronto para produção.**

- Não há backend, banco de dados, API ou painel administrativo neste repositório.
- Login, cadastro e recuperação não autenticam usuários reais.
- Pix/cartão/dinheiro não processam pagamentos; a tela Pix não gera QR Code válido.
- Não há GPS, tracking real, notificações remotas nem estoque em tempo real.
- Dados são locais/de demonstração e não são persistidos em uma conta.
- Não use dados pessoais sensíveis nem dados reais de cartão no protótipo.

O frontend só poderá ser considerado pronto para lançamento após integração e testes com backend seguro, pagamento real via provedor, tratamento de privacidade/LGPD, testes em aparelhos físicos, assets finais, builds assinadas e revisão das exigências das lojas. O backend deve ser a fonte de verdade para preços, estoque, cupons, pedidos, pagamentos e status de entrega.
