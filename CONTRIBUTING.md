# Contribuindo com o NEXUS Delivery

Obrigado por contribuir! O projeto usa React Native, Expo SDK 54 e TypeScript.

## Fluxo de trabalho
1. Crie uma branch com nome claro: `feat/nome`, `fix/nome` ou `docs/nome`.
2. Mantenha alterações focadas e evite misturar UI com integração de backend.
3. Execute `npm run check` e `npx expo-doctor` antes de abrir um pull request.
4. Descreva o problema, a solução, como testar e inclua capturas de tela quando mudar a interface.

## Padrões
- TypeScript strict e componentes tipados.
- Identidade visual: carvão `#080808`, vermelho `#FF2438`, branco `#F8F8F8`.
- Interface em português brasileiro, valores em BRL e acessibilidade em mente.
- Nunca adicionar segredos, tokens, credenciais, dados pessoais ou cartões reais ao repositório.
- Não confiar no cliente para validar preços, estoque, autorização ou status de pagamento.
- Não incluir chaves privadas em variáveis `EXPO_PUBLIC_*`; são valores públicos empacotados no app.

## Escopo
Este repositório contém o app do cliente. APIs, banco de dados e painel administrativo devem ser desenvolvidos e documentados separadamente.
