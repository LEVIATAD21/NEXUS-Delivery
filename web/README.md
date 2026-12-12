# NEXUS Delivery — web

App web com os três lados no mesmo lugar: **cliente**, **loja** e **entregador**. O mesmo pedido atravessa os três.

Pagamento, GPS e login real não entram aqui. É uma demonstração com cardápio, sacola, cozinha e corrida, guardada neste navegador.

## Rodar

Na pasta `web/`:

```bash
npm ci
npm run dev
```

Abre em `http://127.0.0.1:8080`.

## Os três lados

1. **Cliente** — escolhe a loja, monta a sacola e pede. Cupons: `NEXUS10`, `QUEIMA`, `FRETE0`.
2. **Loja** — o ticket cai na fila. Aceita, marca pronto ou esgota um item.
3. **Entrega** — pega a corrida, confirma a entrega e vê o repasse em Ganhos.

Já entram dois pedidos de demonstração: um novo na Brasa do Norte e uma corrida pronta no Lámen Kuro.

## Identidade

Preto `#080808`, grafite `#151515`, vermelho `#FF2438`, branco `#F8F8F8`.

## O que o app resolve

- Taxa de serviço R$ 0, escrita no pedido, sem taxa turbo.
- Preço de balcão, sem pedido mínimo e sem loja patrocinada na busca.
- Loja fechada não aceita pedido. Dá pra retirar no balcão, com frete zero.
- Código da porta só com a sacola na mão. Troco combinado antes de sair.
- Item faltando, pedido errado ou que não chegou volta pro saldo na hora, no valor certo. O caixa da loja não paga essa conta.
- Atraso devolve o frete inteiro. Cancelar antes da cozinha é grátis. Depois, a loja aceita ou não.
- Comissão da loja: 12% só na comida. Frete e gorjeta vão inteiros pra quem entrega. Recusar corrida não tira ponto.
- Conversa direta entre cliente, loja e entregador, sem fila de robô.
