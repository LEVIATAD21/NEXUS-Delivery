import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Este seed é demonstrativo: cria planos, restaurantes, clientes,
// endereços e entregadores de teste. Em produção ele é recusado
// integralmente — contas de demonstração não podem existir em ambiente
// real, independentemente da força da senha.
function resolveSeedPassword(): string {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Seed recusado em produção: este seed é demonstrativo e cria contas de teste. Remova a execução do seed do ambiente de produção.',
    );
  }
  const password = process.env.SEED_PASSWORD;
  if (!password) {
    throw new Error(
      'SEED_PASSWORD não definida: o seed exige uma senha explícita (não existe valor padrão).',
    );
  }
  return password;
}

const RESTAURANT_ID = '11111111-1111-4111-8111-111111111111';
const CUSTOMER_ID = '44444444-4444-4444-8444-444444444444';
const COURIER_ID = '66666666-6666-4666-8666-666666666666';
const ADDRESS_ID = '55555555-5555-4555-8555-555555555555';

async function main(): Promise<void> {
  const password = resolveSeedPassword();
  const passwordHash = await bcrypt.hash(password, 12);

  const freePlan = await prisma.plan.upsert({
    where: { id: '22222222-2222-4222-8222-222222222221' },
    update: {},
    create: {
      id: '22222222-2222-4222-8222-222222222221',
      nome: 'Starter',
      descricao: 'Plano inicial sem mensalidade',
      precoCents: 0,
      maxProdutos: 30,
      funcionalidades: ['cardapio', 'pedidos', 'entregas'],
    },
  });

  const proPlan = await prisma.plan.upsert({
    where: { id: '22222222-2222-4222-8222-222222222222' },
    update: {},
    create: {
      id: '22222222-2222-4222-8222-222222222222',
      nome: 'Pro',
      descricao: 'Mensalidade com catálogo ampliado',
      precoCents: 19900,
      maxProdutos: 500,
      funcionalidades: ['cardapio', 'pedidos', 'entregas', 'relatorios'],
    },
  });

  const restaurant = await prisma.restaurant.upsert({
    where: { id: RESTAURANT_ID },
    update: {},
    create: {
      id: RESTAURANT_ID,
      razaoSocial: 'Cantina da Praça LTDA',
      cnpj: '12345678000190',
      nomeFantasia: 'Cantina da Praça',
      endereco: 'Rua das Flores',
      numero: '120',
      bairro: 'Centro',
      cidade: 'São Paulo',
      uf: 'SP',
      cep: '01001000',
      telefone: '1133334444',
      emailFinanceiro: 'financeiro@cantina.com',
      senhaHash: passwordHash,
      lat: -23.5505,
      lon: -46.6333,
      statusConta: 'ACTIVE',
      planoId: freePlan.id,
      rateioEntrega: 'CUSTOMER',
      taxaBaseCents: 300,
      taxaPorKmCents: 200,
      taxaMinimaCents: 800,
      remuneracaoBaseCents: 300,
      remuneracaoPorKmCents: 150,
      remuneracaoMinimaCents: 500,
    },
  });

  await prisma.restaurantMember.upsert({
    where: { email: 'financeiro@cantina.com' },
    update: {},
    create: {
      restauranteId: restaurant.id,
      nome: 'Proprietário Cantina',
      email: 'financeiro@cantina.com',
      senhaHash: passwordHash,
      papel: 'OWNER',
    },
  });

  await prisma.subscription.upsert({
    where: { restauranteId: restaurant.id },
    update: {},
    create: {
      restauranteId: restaurant.id,
      planoId: freePlan.id,
      status: 'ACTIVE',
    },
  });

  const products = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      nome: 'Pizza Margherita',
      categoria: 'Pizzas',
      descricao: 'Molho de tomate, muçarela e manjericão',
      precoCents: 4590,
      estoque: 40,
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      nome: 'Pizza Calabresa',
      categoria: 'Pizzas',
      descricao: 'Calabresa fatiada e cebola',
      precoCents: 4890,
      estoque: 40,
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      nome: 'Refrigerante 2L',
      categoria: 'Bebidas',
      descricao: 'Garrafa de 2 litros',
      precoCents: 1200,
      estoque: 100,
    },
    {
      id: '33333333-3333-4333-8333-333333333304',
      nome: 'Pudim',
      categoria: 'Sobremesas',
      descricao: 'Pudim de leite condensado',
      precoCents: 890,
      estoque: null,
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: {},
      create: { ...product, restauranteId: restaurant.id, status: true },
    });
  }

  const customer = await prisma.customer.upsert({
    where: { id: CUSTOMER_ID },
    update: {},
    create: {
      id: CUSTOMER_ID,
      nome: 'Ana Souza',
      email: 'ana@exemplo.com',
      senhaHash: passwordHash,
      telefone: '11999998888',
    },
  });

  await prisma.address.upsert({
    where: { id: ADDRESS_ID },
    update: {},
    create: {
      id: ADDRESS_ID,
      clienteId: customer.id,
      apelido: 'Casa',
      rua: 'Avenida Paulista',
      numero: '1000',
      complemento: 'Apto 42',
      bairro: 'Bela Vista',
      cidade: 'São Paulo',
      uf: 'SP',
      cep: '01310100',
      lat: -23.5614,
      lon: -46.6559,
      principal: true,
    },
  });

  const courier = await prisma.courier.upsert({
    where: { id: COURIER_ID },
    update: {},
    create: {
      id: COURIER_ID,
      nome: 'João Entregador',
      cpfCnpj: '12345678909',
      email: 'joao@entregador.com',
      senhaHash: passwordHash,
      telefone: '11988887777',
      statusCadastro: 'ACTIVE',
      veiculo: 'Moto',
    },
  });

  await prisma.courierRestaurant.upsert({
    where: {
      entregadorId_restauranteId: {
        entregadorId: courier.id,
        restauranteId: restaurant.id,
      },
    },
    update: {},
    create: {
      entregadorId: courier.id,
      restauranteId: restaurant.id,
    },
  });

  // Subcontas aprovadas no provedor MOCK para permitir o fluxo financeiro local.
  await prisma.providerAccount.upsert({
    where: { providerAccountId: 'mock_acc_restaurant_seed' },
    update: {},
    create: {
      ownerType: 'RESTAURANT',
      ownerId: restaurant.id,
      provider: 'MOCK',
      providerAccountId: 'mock_acc_restaurant_seed',
      walletId: 'mock_wallet_restaurant_seed',
      accountMode: 'SUBACCOUNT',
      status: 'APPROVED',
      canReceive: true,
    },
  });

  await prisma.providerAccount.upsert({
    where: { providerAccountId: 'mock_acc_courier_seed' },
    update: {},
    create: {
      ownerType: 'COURIER',
      ownerId: courier.id,
      provider: 'MOCK',
      providerAccountId: 'mock_acc_courier_seed',
      walletId: 'mock_wallet_courier_seed',
      accountMode: 'SUBACCOUNT',
      status: 'APPROVED',
      canReceive: true,
    },
  });

  console.log(
    JSON.stringify(
      {
        seed: 'ok',
        plans: [freePlan.nome, proPlan.nome],
        credenciais: {
          cliente: 'ana@exemplo.com',
          restaurante: 'financeiro@cantina.com',
          entregador: 'joao@entregador.com',
          senhaConfigurada: true,
        },
        restaurantId: restaurant.id,
        customerId: customer.id,
        courierId: courier.id,
        addressId: ADDRESS_ID,
        produtoIds: products.map((p) => p.id),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
