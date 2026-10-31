import { Injectable } from '@nestjs/common';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';
import {
  normalizePagination,
  pageOf,
  PaginationQuery,
} from '../../common/utils/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/auth.types';
import { PaymentsService } from '../payments/payments.service';
import { assertDeliveryTransition } from '../orders/order-state';

const DELIVERY_INCLUDE = {
  pedido: {
    select: {
      id: true,
      status: true,
      valorProdutosCents: true,
      valorEntregaCents: true,
      valorTotalCents: true,
      pagadorEntrega: true,
      enderecoSnapshot: true,
      observacao: true,
    },
  },
  restaurante: {
    select: { id: true, nomeFantasia: true, endereco: true, telefone: true },
  },
} satisfies Prisma.DeliveryInclude;

@Injectable()
export class DeliveriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
  ) {}

  async available(user: AuthUser, query: PaginationQuery) {
    const courier = await this.requireActiveCourier(user);
    const { page, pageSize, skip } = normalizePagination(query);

    const partnerships = await this.prisma.courierRestaurant.findMany({
      where: { entregadorId: courier.id, ativo: true },
      select: { restauranteId: true },
    });

    const where: Prisma.DeliveryWhereInput = {
      entregadorId: null,
      status: { in: ['SOLICITADA', 'OFERECIDA'] },
      pedido: { status: { in: ['ACEITO', 'PREPARANDO', 'PRONTO'] } },
      ...(partnerships.length
        ? { restauranteId: { in: partnerships.map((p) => p.restauranteId) } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.delivery.findMany({
        where,
        include: DELIVERY_INCLUDE,
        orderBy: { dataOferta: 'asc' },
        skip,
        take: pageSize,
      }),
      this.prisma.delivery.count({ where }),
    ]);

    return pageOf(
      items.map((delivery) => this.offerResponse(delivery)),
      total,
      page,
      pageSize,
    );
  }

  async accept(user: AuthUser, deliveryId: string) {
    const courier = await this.requireActiveCourier(user);

    const delivery = await this.prisma.delivery.findFirst({
      where: {
        id: deliveryId,
        entregadorId: null,
        status: { in: ['SOLICITADA', 'OFERECIDA'] },
      },
    });
    if (!delivery) {
      throw DomainError.conflict(
        'DELIVERY_NOT_AVAILABLE',
        'Entrega indisponível ou já aceita por outro entregador',
      );
    }
    assertDeliveryTransition(delivery.status, 'ACEITA');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.delivery.updateMany({
        where: {
          id: delivery.id,
          entregadorId: null,
          status: { in: ['SOLICITADA', 'OFERECIDA'] },
        },
        data: {
          entregadorId: courier.id,
          status: 'ACEITA',
          dataAceite: new Date(),
        },
      });
      if (updated.count === 0) {
        throw DomainError.conflict(
          'DELIVERY_ALREADY_TAKEN',
          'Outro entregador aceitou esta entrega primeiro',
        );
      }

      await tx.courierRestaurant.upsert({
        where: {
          entregadorId_restauranteId: {
            entregadorId: courier.id,
            restauranteId: delivery.restauranteId,
          },
        },
        create: {
          entregadorId: courier.id,
          restauranteId: delivery.restauranteId,
        },
        update: { ativo: true },
      });

      return tx.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
        include: DELIVERY_INCLUDE,
      });
    });
  }

  async pickup(user: AuthUser, deliveryId: string) {
    const delivery = await this.requireCourierDelivery(user, deliveryId);
    assertDeliveryTransition(delivery.status, 'COLETADA');

    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: delivery.pedidoId },
    });
    // RN-016: coleta só após o restaurante confirmar o preparo.
    if (order.status !== 'PRONTO') {
      throw DomainError.unprocessable(
        'DELIVERY_ORDER_NOT_READY',
        'O pedido ainda não está pronto para coleta',
      );
    }

    return this.prisma.delivery.update({
      where: { id: delivery.id },
      data: { status: 'COLETADA', dataColeta: new Date() },
      include: DELIVERY_INCLUDE,
    });
  }

  async deliver(user: AuthUser, deliveryId: string) {
    const delivery = await this.requireCourierDelivery(user, deliveryId);
    assertDeliveryTransition(delivery.status, 'ENTREGUE');

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.delivery.update({
        where: { id: delivery.id },
        data: { status: 'ENTREGUE', dataEntrega: now },
        include: DELIVERY_INCLUDE,
      });

      if (delivery.pedido.status === 'PRONTO') {
        await tx.order.update({
          where: { id: delivery.pedidoId },
          data: { status: 'ENTREGUE', entregueEm: now },
        });
      }

      return result;
    });

    // RN-009/RN-010: receita do entregador só é reconhecida com entrega paga.
    await this.payments.settleDeliveryForOrder(delivery.pedidoId);

    return updated;
  }

  async refuse(user: AuthUser, deliveryId: string) {
    await this.requireCourierDelivery(user, deliveryId);

    const delivery = await this.prisma.delivery.findFirstOrThrow({
      where: { id: deliveryId },
    });
    assertDeliveryTransition(delivery.status, 'RECUSADA');

    return this.prisma.delivery.update({
      where: { id: deliveryId },
      data: { status: 'RECUSADA', entregadorId: null },
      include: DELIVERY_INCLUDE,
    });
  }

  async myDeliveries(user: AuthUser, query: PaginationQuery) {
    const courier = await this.requireActiveCourier(user);
    const { page, pageSize, skip } = normalizePagination(query);

    const where: Prisma.DeliveryWhereInput = { entregadorId: courier.id };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.delivery.findMany({
        where,
        include: DELIVERY_INCLUDE,
        orderBy: { criadoEm: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.delivery.count({ where }),
    ]);

    return pageOf(items, total, page, pageSize);
  }

  private async requireActiveCourier(user: AuthUser) {
    const courier = await this.prisma.courier.findUnique({
      where: { id: user.courierId },
    });
    if (!courier) {
      throw DomainError.notFound(
        'COURIER_NOT_FOUND',
        'Entregador não encontrado',
      );
    }
    if (courier.statusCadastro !== 'ACTIVE') {
      throw DomainError.forbidden(
        'COURIER_NOT_ACTIVE',
        'Cadastro do entregador ainda não foi aprovado',
      );
    }
    return courier;
  }

  private async requireCourierDelivery(user: AuthUser, deliveryId: string) {
    const delivery = await this.prisma.delivery.findUnique({
      where: { id: deliveryId },
      include: { pedido: true },
    });
    if (!delivery) {
      throw DomainError.notFound('DELIVERY_NOT_FOUND', 'Entrega não encontrada');
    }
    if (delivery.entregadorId !== user.courierId) {
      throw DomainError.forbidden(
        'DELIVERY_FORBIDDEN',
        'Entrega atribuída a outro entregador',
      );
    }
    return delivery;
  }

  private offerResponse(delivery: {
    id: string;
    status: DeliveryStatus;
    distanciaKm: Prisma.Decimal;
    valorEntregaCents: number;
    valorRemuneracaoCents: number;
    localColeta: Prisma.JsonValue;
    localEntrega: Prisma.JsonValue;
    restaurante: unknown;
    pedido: unknown;
  }) {
    return {
      id: delivery.id,
      status: delivery.status,
      distanciaKm: Number(delivery.distanciaKm),
      valorEntregaCents: delivery.valorEntregaCents,
      // RN-006: remuneração exibida antes da aceitação.
      valorRemuneracaoCents: delivery.valorRemuneracaoCents,
      localColeta: delivery.localColeta,
      localEntrega: delivery.localEntrega,
      restaurante: delivery.restaurante,
      pedido: delivery.pedido,
    };
  }
}
