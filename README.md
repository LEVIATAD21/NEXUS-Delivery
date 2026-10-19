# NEXUS Delivery

Aplicativo de delivery multiplataforma, com identidade visual preta, vermelha e branca. Este repositório contém **somente o frontend do lado do cliente**.

## Stack

- React Native + Expo SDK 54
- TypeScript
- Dados fictícios no próprio app e estado local
- Animações leves com React Native Animated

## Executar

Requisitos: Node.js 20+ e npm.

```bash
npm install
npx expo start
```

Escaneie o QR code pelo Expo Go ou execute em um simulador Android/iOS. Para abrir no navegador, instale os pacotes web compatíveis com a versão do Expo antes de usar o script web.

## Funcionalidades demonstrativas

- Boas-vindas e fluxos visuais de entrar, criar conta e recuperar acesso
- Início com destaques, categorias, ofertas e restaurantes
- Busca de restaurantes e pratos, filtros de categoria, ordenação e filtro de abertos
- Página de restaurante, cardápio, detalhes do produto, quantidade e observações
- Favoritos de restaurantes e pratos
- Carrinho com quantidades, remoção, subtotal, taxa de entrega e cupons de demonstração
- Cadastro e seleção local de endereços
- Checkout com seleção de Pix, cartão ou dinheiro
- Tela Pix ilustrativa, confirmação e acompanhamento com etapas simuláveis
- Histórico e detalhes do pedido, avaliação por estrelas e comentário
- Perfil, edição de dados, preferências, notificações, ajuda e perguntas frequentes
- Navegação inferior, estados vazios, feedbacks rápidos e transições animadas

## Limites importantes

- **Não existe backend**: não há servidor, banco de dados, API ou painel administrativo neste projeto.
- **Não existe autenticação real**: entrar/cadastrar/recuperar acesso são fluxos visuais locais.
- **Não há pagamentos reais**: Pix, cartão e dinheiro são apenas opções de demonstração; não existe cobrança nem QR Code válido.
- **Não há GPS ou rastreamento real**: mapa e status de entrega são ilustrativos e podem ser avançados manualmente.
- Os dados não são persistidos em uma conta e podem ser perdidos ao reiniciar o app.
- Não use dados pessoais sensíveis nem dados reais de cartão no protótipo.

## Antes de publicar

Será necessário conectar um backend seguro para contas, restaurantes, disponibilidade, estoque, pedidos, preços, cupons e permissões; integrar um gateway de pagamento; implementar notificações e rastreamento real; adicionar testes em aparelhos Android/iOS; e revisar privacidade, segurança e obrigações legais aplicáveis.
