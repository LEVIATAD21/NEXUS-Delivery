import { DeliveryStatus, OrderStatus } from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';

const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDENTE: [
    'ACEITO',
    'NAO_ACEITO',
    'CANCELADO_PELO_RESTAURANTE',
    'CANCELADO_PELO_CLIENTE',
  ],
  ACEITO: [
    'PREPARANDO',
    'CANCELADO_PELO_RESTAURANTE',
    'CANCELADO_PELO_CLIENTE',
  ],
  PREPARANDO: ['PRONTO', 'CANCELADO_PELO_RESTAURANTE'],
  PRONTO: ['ENTREGUE'],
  ENTREGUE: ['CONCLUIDO'],
  CONCLUIDO: [],
  CANCELADO_PELO_RESTAURANTE: [],
  CANCELADO_PELO_CLIENTE: [],
  NAO_ACEITO: [],
};

export function canTransitionOrder(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertOrderTransition(
  from: OrderStatus,
  to: OrderStatus,
): void {
  if (!canTransitionOrder(from, to)) {
    throw new DomainError(
      'ORDER_INVALID_TRANSITION',
      `Transição de pedido inválida: ${from} -> ${to}`,
      422,
      { from, to },
    );
  }
}

const DELIVERY_TRANSITIONS: Record<DeliveryStatus, DeliveryStatus[]> = {
  SOLICITADA: ['OFERECIDA', 'CANCELADA'],
  OFERECIDA: ['ACEITA', 'RECUSADA', 'FALHA', 'CANCELADA'],
  ACEITA: ['COLETADA', 'FALHA', 'CANCELADA'],
  COLETADA: ['EM_TRANSITO', 'ENTREGUE', 'FALHA'],
  EM_TRANSITO: ['ENTREGUE', 'FALHA'],
  ENTREGUE: ['FINALIZADO'],
  FINALIZADO: [],
  RECUSADA: ['OFERECIDA', 'CANCELADA'],
  CANCELADA: [],
  FALHA: ['OFERECIDA', 'CANCELADA'],
};

export function canTransitionDelivery(
  from: DeliveryStatus,
  to: DeliveryStatus,
): boolean {
  return DELIVERY_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertDeliveryTransition(
  from: DeliveryStatus,
  to: DeliveryStatus,
): void {
  if (!canTransitionDelivery(from, to)) {
    throw new DomainError(
      'DELIVERY_INVALID_TRANSITION',
      `Transição de entrega inválida: ${from} -> ${to}`,
      422,
      { from, to },
    );
  }
}

export const TERMINAL_ORDER_STATUSES: OrderStatus[] = [
  'CONCLUIDO',
  'CANCELADO_PELO_RESTAURANTE',
  'CANCELADO_PELO_CLIENTE',
  'NAO_ACEITO',
];
