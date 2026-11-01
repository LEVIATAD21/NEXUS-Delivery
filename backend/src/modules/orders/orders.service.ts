import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';
import { haversineKm } from '../../common/utils/geo.util';
import {
  normalizePagination,
  pageOf,
} from '../../common/utils/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/auth.types';
import { APP_CONFIG } from '../../config/app-config.module';
import { AppConfig } from '../../config/app.config';
import { Inject } from '@nestjs/common';
import {
  calculateDeliveryPricing,
  sumItemsCents,
} from '../pricing/pricing';
import { PaymentsService } from '../payments/payments.service';
import { assertOrderTransition } from './order-state';
import {
  CancelOrderDto,
  CreateOrderDto,
  ListOrdersQuery,
  RejectOrderDto,
} from './dto/order.dto';

const ORDER_DETAIL_INCLUDE = {
  itens: true,
  entrega: true,
  pagamento: {
    select: {
      id: true,
      status: true,
      provider: true,
      formaPagamento: true,
      totalCents: true,
    },
  },
} satisfies Prisma.OrderInclude;

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private expiryTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  onModuleInit(): void {
    if (this.config.nodeEnv === 'test') return;
    this.expiryTimer = setInterval(
      () => void this.expirePendingOrders().catch(() => undefined),
      60_000,
    );
    this.expiryTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  async create(user: AuthUser, dto: CreateOrderDto) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { id: dto.restauranteId, statusConta: 'ACTIVE' },
    });
    if (!restaurant) {
      throw DomainError.notFound(
        'RESTAURANT_NOT_FOUND',
        'Restaurante não encontrado ou inativo',
      );
    }

    const payer = dto.pagadorEntrega ?? restaurant.rateioEntrega;
    if (
      dto.pagadorEntrega === 'RESTAURANT' &&
      restaurant.rateioEntrega !== 'RESTAURANT'
    ) {
      throw DomainError.unprocessable(
        'DELIVERY_PAYER_NOT_ALLOWED',
        'Este restaurante não permite que ele próprio pague a entrega',
      );
    }

    const address = await this.prisma.address.findFirst({
      where: { id: dto.enderecoId, clienteId: user.sub },
    });
    if (!address) {
      throw DomainError.notFound(
        'ADDRESS_NOT_FOUND',
        'Endereço não encontrado para este cliente',
      );
    }

    const productIds = dto.itens.map((item) => item.produtoId);
    if (new Set(productIds).size !== productIds.length) {
      throw DomainError.unprocessable(
        'ORDER_DUPLICATE_ITEM',
        'Um produto não pode se repetir no mesmo pedido',
      );
    }

    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
        restauranteId: restaurant.id,
        status: true,
      },
    });
    if (products.length !== productIds.length) {
      throw DomainError.unprocessable(
        'ORDER_INVALID_ITEMS',
        'Um ou mais produtos são inválidos ou estão indisponíveis',
      );
    }

    const productById = new Map(products.map((p) => [p.id, p]));
    const lines = dto.itens.map((item) => {
      const product = productById.get(item.produtoId)!;
      if (product.estoque !== null && product.estoque < item.quantidade) {
        throw DomainError.conflict(
          'PRODUCT_OUT_OF_STOCK',
          `Estoque insuficiente para ${product.nome}`,
        );
      }
      return {
        produtoId: product.id,
        nomeSnapshot: product.nome,
        precoUnitCents: product.precoCents,
        quantidade: item.quantidade,
        observacao: item.observacao,
      };
    });

    if (!restaurant.lat || !restaurant.lon || !address.lat || !address.lon) {
      throw DomainError.unprocessable(
        'ORDER_LOCATION_REQUIRED',
        'Restaurante e endereço precisam de coordenadas para calcular a entrega',
      );
    }

    const distanciaKm = haversineKm(
      { lat: Number(restaurant.lat), lon: Number(restaurant.lon) },
      { lat: Number(address.lat), lon: Number(address.lon) },
    );

    const pricing = calculateDeliveryPricing(restaurant, distanciaKm);
    const valorProdutosCents = sumItemsCents(lines);
    const valorTotalCents =
      valorProdutosCents +
      (payer === 'CUSTOMER' ? pricing.valorEntregaCents : 0);

    const expiraEm = new Date(
      Date.now() + this.config.orderAcceptTimeoutMinutes * 60_000,
    );

    const order = await this.prisma.$transaction(async (tx) => {
      for (const line of lines) {
        const product = productById.get(line.produtoId)!;
        if (product.estoque === null) continue;

        const updated = await tx.product.updateMany({
          where: {
            id: product.id,
            restauranteId: restaurant.id,
            estoque: { gte: line.quantidade },
          },
          data: { estoque: { decrement: line.quantidade } },
        });
        if (updated.count === 0) {
          throw DomainError.conflict(
            'PRODUCT_OUT_OF_STOCK',
            `Estoque insuficiente para ${product.nome}`,
          );
        }
      }

      return tx.order.create({
        data: {
          restauranteId: restaurant.id,
          clienteId: user.sub,
          valorProdutosCents,
          valorEntregaCents: pricing.valorEntregaCents,
          valorRemuneracaoCents: pricing.valorRemuneracaoCents,
          taxaPlataformaCents: pricing.taxaPlataformaCents,
          valorTotalCents,
          distanciaKm,
          status: 'PENDENTE',
          formaPagamento: dto.formaPagamento,
          pagadorEntrega: payer,
          observacao: dto.observacao,
          expiraEm,
          enderecoSnapshot: {
            rua: address.rua,
            numero: address.numero,
            complemento: address.complemento,
            bairro: address.bairro,
            cidade: address.cidade,
            uf: address.uf,
            cep: address.cep,
            lat: address.lat ? Number(address.lat) : null,
            lon: address.lon ? Number(address.lon) : null,
          },
          itens: { create: lines },
        },
        include: ORDER_DETAIL_INCLUDE,
      });
    });

    return this.toResponse(order);
  }

  async list(user: AuthUser, query: ListOrdersQuery) {
    const { page, pageSize, skip } = normalizePagination(query);
    const where = this.scopeWhere(user, query.status);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: {
          itens: { select: { quantidade: true, nomeSnapshot: true } },
          entrega: {
            select: { id: true, status: true, entregadorId: true },
          },
          pagamento: { select: { id: true, status: true } },
        },
        orderBy: { criadoEm: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);

    return pageOf(items, total, page, pageSize);
  }

  async getById(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (!order) {
      throw DomainError.notFound('ORDER_NOT_FOUND', 'Pedido não encontrado');
    }
    this.assertCanView(user, order.clienteId, order.restauranteId, order.entrega?.entregadorId);
    return this.toResponse(order);
  }

  async accept(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (!order) {
      throw DomainError.notFound('ORDER_NOT_FOUND', 'Pedido não encontrado');
    }
    if (order.restauranteId !== user.restaurantId) {
      throw DomainError.forbidden('ORDER_FORBIDDEN', 'Pedido de outro restaurante');
    }

    if (order.status !== 'PENDENTE') {
      if (order.entrega) return this.toResponse(order);
      throw DomainError.unprocessable(
        'ORDER_NOT_PENDING',
        'Somente pedidos pendentes podem ser aceitos',
      );
    }

    const now = new Date();
    if (order.expiraEm <= now) {
      await this.prisma.$transaction(async (tx) => {
        const expired = await tx.order.updateMany({
          where: { id, status: 'PENDENTE' },
          data: {
            status: 'NAO_ACEITO',
            canceladoEm: now,
            motivoCancelamento: 'Prazo de aceite expirado',
          },
        });
        if (expired.count > 0) await this.restoreStock(tx, order.itens);
      });
      throw DomainError.conflict(
        'ORDER_ACCEPT_EXPIRED',
        'O prazo para aceite deste pedido expirou',
      );
    }

    const accepted = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id, status: 'PENDENTE' },
        data: { status: 'ACEITO', aceitoEm: now },
      });
      if (updated.count === 0) {
        throw DomainError.conflict(
          'ORDER_ALREADY_PROCESSED',
          'Pedido já foi processado por outra requisição',
        );
      }

      if (!order.entrega) {
        await tx.delivery.create({
          data: {
            pedidoId: order.id,
            restauranteId: order.restauranteId,
            status: 'OFERECIDA',
            distanciaKm: order.distanciaKm,
            valorEntregaCents: order.valorEntregaCents,
            valorRemuneracaoCents: order.valorRemuneracaoCents,
            taxaPlataformaCents: order.taxaPlataformaCents,
            localColeta: {
              restauranteId: order.restauranteId,
              endereco: order.enderecoSnapshot as Prisma.InputJsonValue,
            },
            localEntrega: order.enderecoSnapshot as Prisma.InputJsonValue,
            dataOferta: now,
          },
        });
      }

      return tx.order.findUniqueOrThrow({
        where: { id },
        include: ORDER_DETAIL_INCLUDE,
      });
    });

    return this.toResponse(accepted);
  }

  async setStatus(
    user: AuthUser,
    id: string,
    target: 'PREPARANDO' | 'PRONTO' | 'CONCLUIDO',
  ) {
    const order = await this.requireRestaurantOrder(user, id);
    assertOrderTransition(order.status, target);

    const now = new Date();
    const data: Prisma.OrderUpdateInput = { status: target };
    if (target === 'PRONTO') data.prontoEm = now;

    const updated = await this.prisma.order.update({
      where: { id },
      data,
      include: ORDER_DETAIL_INCLUDE,
    });

    if (target === 'CONCLUIDO') {
      await this.prisma.delivery.updateMany({
        where: { pedidoId: id, status: 'ENTREGUE' },
        data: { status: 'FINALIZADO' },
      });
    }

    return this.toResponse(updated);
  }

  async reject(user: AuthUser, id: string, dto: RejectOrderDto) {
    const order = await this.requireRestaurantOrder(user, id);
    assertOrderTransition(order.status, 'CANCELADO_PELO_RESTAURANTE');

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.order.update({
        where: { id },
        data: {
          status: 'CANCELADO_PELO_RESTAURANTE',
          canceladoEm: new Date(),
          motivoCancelamento: dto.motivo ?? 'Recusado pelo restaurante',
        },
        include: ORDER_DETAIL_INCLUDE,
      });
      await this.restoreStock(tx, order.itens);
      await tx.delivery.updateMany({
        where: { pedidoId: id, status: { in: ['SOLICITADA', 'OFERECIDA', 'ACEITA'] } },
        data: { status: 'CANCELADA', motivoFalha: dto.motivo },
      });
      return result;
    });

    await this.refundIfPaid(id, dto.motivo ?? 'Pedido recusado pelo restaurante');
    return this.toResponse(updated);
  }

  async cancel(user: AuthUser, id: string, dto: CancelOrderDto) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (!order) {
      throw DomainError.notFound('ORDER_NOT_FOUND', 'Pedido não encontrado');
    }
    this.assertCanView(user, order.clienteId, order.restauranteId, order.entrega?.entregadorId);

    const target: OrderStatus =
      user.role === 'CUSTOMER'
        ? 'CANCELADO_PELO_CLIENTE'
        : 'CANCELADO_PELO_RESTAURANTE';

    // RN-015/RN-017: após coleta, cancelamento exige aprovação manual.
    if (
      order.entrega?.dataColeta ||
      ['COLETADA', 'EM_TRANSITO', 'ENTREGUE', 'FINALIZADO'].includes(
        order.entrega?.status ?? '',
      )
    ) {
      throw DomainError.unprocessable(
        'ORDER_CANCEL_AFTER_PICKUP',
        'Pedido já coletado: cancelamento exige aprovação manual',
      );
    }
    assertOrderTransition(order.status, target);

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.order.update({
        where: { id },
        data: {
          status: target,
          canceladoEm: new Date(),
          motivoCancelamento: dto.motivo,
        },
        include: ORDER_DETAIL_INCLUDE,
      });
      await this.restoreStock(tx, order.itens);
      await tx.delivery.updateMany({
        where: {
          pedidoId: id,
          status: { in: ['SOLICITADA', 'OFERECIDA', 'ACEITA'] },
        },
        data: { status: 'CANCELADA', motivoFalha: dto.motivo },
      });
      return result;
    });

    await this.refundIfPaid(id, dto.motivo ?? 'Pedido cancelado');
    return this.toResponse(updated);
  }

  async expirePendingOrders(): Promise<number> {
    const now = new Date();
    const expired = await this.prisma.order.findMany({
      where: { status: 'PENDENTE', expiraEm: { lte: now } },
      include: { itens: true },
      take: 100,
    });

    let count = 0;
    for (const order of expired) {
      await this.prisma.$transaction(async (tx) => {
        const updated = await tx.order.updateMany({
          where: { id: order.id, status: 'PENDENTE' },
          data: {
            status: 'NAO_ACEITO',
            canceladoEm: now,
            motivoCancelamento: 'Prazo de aceite expirado',
          },
        });
        if (updated.count === 0) return;
        await this.restoreStock(tx, order.itens);
        count += 1;
      });
    }
    return count;
  }

  private async refundIfPaid(orderId: string, motivo: string) {
    await this.payments
      .refundByOrderCancellation(orderId, motivo)
      .catch(() => undefined);
  }

  private async requireRestaurantOrder(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (!order) {
      throw DomainError.notFound('ORDER_NOT_FOUND', 'Pedido não encontrado');
    }
    if (order.restauranteId !== user.restaurantId) {
      throw DomainError.forbidden('ORDER_FORBIDDEN', 'Pedido de outro restaurante');
    }
    return order;
  }

  private async restoreStock(
    tx: Prisma.TransactionClient,
    items: Array<{ produtoId: string; quantidade: number }>,
  ): Promise<void> {
    for (const item of items) {
      const product = await tx.product.findUnique({
        where: { id: item.produtoId },
        select: { estoque: true },
      });
      if (product && product.estoque !== null) {
        await tx.product.update({
          where: { id: item.produtoId },
          data: { estoque: { increment: item.quantidade } },
        });
      }
    }
  }

  private scopeWhere(
    user: AuthUser,
    status?: OrderStatus,
  ): Prisma.OrderWhereInput {
    const base: Prisma.OrderWhereInput = status ? { status } : {};
    if (user.role === 'ADMIN') return base;
    if (user.role === 'CUSTOMER') return { ...base, clienteId: user.sub };
    if (user.role === 'RESTAURANT') {
      return { ...base, restauranteId: user.restaurantId };
    }
    return { ...base, entrega: { entregadorId: user.courierId } };
  }

  private assertCanView(
    user: AuthUser,
    customerId: string,
    restaurantId: string,
    courierId?: string | null,
  ): void {
    const allowed =
      user.role === 'ADMIN' ||
      (user.role === 'CUSTOMER' && customerId === user.sub) ||
      (user.role === 'RESTAURANT' && restaurantId === user.restaurantId) ||
      (user.role === 'COURIER' && courierId === user.courierId);

    if (!allowed) {
      // Oculta a existência do pedido: resposta idêntica ao caso
      // "não encontrado" para impedir que um usuário autenticado
      // enumere pedidos de terceiros (BOLA/IDOR).
      throw DomainError.notFound('ORDER_NOT_FOUND', 'Pedido não encontrado');
    }
  }

  private toResponse(order: {
    id: string;
    status: OrderStatus;
    valorProdutosCents: number;
    valorEntregaCents: number;
    valorTotalCents: number;
    valorRemuneracaoCents: number;
    taxaPlataformaCents: number;
    pagadorEntrega: string;
    formaPagamento: string;
    distanciaKm: Prisma.Decimal;
    expiraEm: Date;
    criadoEm: Date;
    itens: unknown;
    entrega?: unknown;
    pagamento?: unknown;
  }) {
    return {
      pedidoId: order.id,
      status: order.status,
      valorProdutos: order.valorProdutosCents,
      valorEntrega: order.valorEntregaCents,
      valorTotal: order.valorTotalCents,
      taxaPlataforma: order.taxaPlataformaCents,
      remuneracaoEntregador: order.valorRemuneracaoCents,
      pagadorEntrega: order.pagadorEntrega,
      formaPagamento: order.formaPagamento,
      distanciaKm: Number(order.distanciaKm),
      expiraEm: order.expiraEm,
      criadoEm: order.criadoEm,
      itens: order.itens,
      entrega: order.entrega ?? null,
      pagamento: order.pagamento ?? null,
    };
  }
}
