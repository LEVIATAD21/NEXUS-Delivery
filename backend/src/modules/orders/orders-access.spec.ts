import { AuthUser } from '../../auth/auth.types';
import { DomainError } from '../../common/errors/domain-error';
import { OrdersService } from './orders.service';

const ORDER_ID = '10101010-1010-4101-8101-101010101010';

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    clienteId: 'customer-a',
    restauranteId: 'restaurant-1',
    entrega: null,
    pagamento: null,
    status: 'PENDENTE',
    valorProdutosCents: 4590,
    valorEntregaCents: 800,
    valorTotalCents: 5390,
    valorRemuneracaoCents: 300,
    taxaPlataformaCents: 300,
    pagadorEntrega: 'CUSTOMER',
    formaPagamento: 'PIX',
    distanciaKm: 3.5,
    expiraEm: new Date('2026-11-01T12:00:00Z'),
    criadoEm: new Date('2026-11-01T11:00:00Z'),
    itens: [],
    ...overrides,
  };
}

function makeService(order: unknown) {
  const prisma = {
    order: { findUnique: jest.fn().mockResolvedValue(order) },
  };
  const service = new OrdersService(prisma as never, {} as never, {} as never);
  return { service, prisma };
}

async function catchDomainError(
  promise: Promise<unknown>,
): Promise<DomainError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error('esperava DomainError, mas a chamada teve sucesso');
}

function errorBody(error: DomainError) {
  return { status: error.status, code: error.code, message: error.message };
}

const owner: AuthUser = {
  sub: 'customer-a',
  subjectType: 'CUSTOMER',
  role: 'CUSTOMER',
  name: 'Ana',
  email: 'ana@exemplo.com',
};

const intruder: AuthUser = {
  sub: 'customer-b',
  subjectType: 'CUSTOMER',
  role: 'CUSTOMER',
  name: 'Intruso',
  email: 'intruso@exemplo.com',
};

describe('isolamento de pedidos (BOLA/IDOR)', () => {
  it('responde 404 para pedido inexistente', async () => {
    const { service } = makeService(null);
    const error = await catchDomainError(service.getById(owner, ORDER_ID));
    expect(errorBody(error)).toEqual({
      status: 404,
      code: 'ORDER_NOT_FOUND',
      message: 'Pedido não encontrado',
    });
  });

  it('responde de forma IDÊNTICA para pedido alheio (não revela existência)', async () => {
    const { service } = makeService(makeOrder());
    const error = await catchDomainError(service.getById(intruder, ORDER_ID));

    // O corpo do erro deve ser indistinguível do caso "não existe":
    // é isso que impede a enumeração de pedidos de terceiros.
    expect(errorBody(error)).toEqual({
      status: 404,
      code: 'ORDER_NOT_FOUND',
      message: 'Pedido não encontrado',
    });
    expect(error.code).not.toBe('ORDER_FORBIDDEN');
    expect(error.status).not.toBe(403);
  });

  it('o dono continua vendo o próprio pedido', async () => {
    const { service } = makeService(makeOrder());
    const response = await service.getById(owner, ORDER_ID);
    expect(response).toMatchObject({ pedidoId: ORDER_ID });
  });

  it('restaurante dono, entregador designado e admin veem o pedido', async () => {
    const { service } = makeService(
      makeOrder({ entrega: { entregadorId: 'courier-1' } }),
    );

    const restaurant: AuthUser = {
      sub: 'member-1',
      subjectType: 'RESTAURANT',
      role: 'RESTAURANT',
      name: 'Cantina',
      email: 'financeiro@cantina.com',
      restaurantId: 'restaurant-1',
    };
    const courier: AuthUser = {
      sub: 'courier-1',
      subjectType: 'COURIER',
      role: 'COURIER',
      name: 'João',
      email: 'joao@entregador.com',
      courierId: 'courier-1',
    };
    const admin: AuthUser = {
      sub: 'admin-1',
      subjectType: 'ADMIN',
      role: 'ADMIN',
      name: 'Admin',
      email: 'admin@nexus.local',
    };

    await expect(service.getById(restaurant, ORDER_ID)).resolves.toMatchObject({
      pedidoId: ORDER_ID,
    });
    await expect(service.getById(courier, ORDER_ID)).resolves.toMatchObject({
      pedidoId: ORDER_ID,
    });
    await expect(service.getById(admin, ORDER_ID)).resolves.toMatchObject({
      pedidoId: ORDER_ID,
    });
  });

  it('restaurante de outro tenant também recebe 404 idêntico', async () => {
    const { service } = makeService(makeOrder());
    const otherRestaurant: AuthUser = {
      sub: 'member-2',
      subjectType: 'RESTAURANT',
      role: 'RESTAURANT',
      name: 'Outra',
      email: 'outra@cantina.com',
      restaurantId: 'restaurant-2',
    };
    const error = await catchDomainError(
      service.getById(otherRestaurant, ORDER_ID),
    );
    expect(errorBody(error)).toEqual({
      status: 404,
      code: 'ORDER_NOT_FOUND',
      message: 'Pedido não encontrado',
    });
  });
});
