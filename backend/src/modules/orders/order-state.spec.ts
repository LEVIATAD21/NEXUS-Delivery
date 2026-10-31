import {
  assertDeliveryTransition,
  assertOrderTransition,
  canTransitionDelivery,
  canTransitionOrder,
} from './order-state';

describe('máquina de estados do pedido', () => {
  it('permite o fluxo feliz', () => {
    expect(canTransitionOrder('PENDENTE', 'ACEITO')).toBe(true);
    expect(canTransitionOrder('ACEITO', 'PREPARANDO')).toBe(true);
    expect(canTransitionOrder('PREPARANDO', 'PRONTO')).toBe(true);
    expect(canTransitionOrder('PRONTO', 'ENTREGUE')).toBe(true);
    expect(canTransitionOrder('ENTREGUE', 'CONCLUIDO')).toBe(true);
  });

  it('bloqueia pular etapas e reabrir pedido concluído', () => {
    expect(canTransitionOrder('PENDENTE', 'ENTREGUE')).toBe(false);
    expect(canTransitionOrder('CONCLUIDO', 'ACEITO')).toBe(false);
    expect(() =>
      assertOrderTransition('CONCLUIDO', 'CANCELADO_PELO_CLIENTE'),
    ).toThrow('Transição de pedido inválida');
  });

  it('permite cancelamento antes da coleta', () => {
    expect(canTransitionOrder('PENDENTE', 'CANCELADO_PELO_CLIENTE')).toBe(true);
    expect(canTransitionOrder('ACEITO', 'CANCELADO_PELO_CLIENTE')).toBe(true);
    expect(canTransitionOrder('PREPARANDO', 'CANCELADO_PELO_CLIENTE')).toBe(
      false,
    );
  });
});

describe('máquina de estados da entrega', () => {
  it('permite o fluxo de entrega', () => {
    expect(canTransitionDelivery('OFERECIDA', 'ACEITA')).toBe(true);
    expect(canTransitionDelivery('ACEITA', 'COLETADA')).toBe(true);
    expect(canTransitionDelivery('COLETADA', 'ENTREGUE')).toBe(true);
    expect(canTransitionDelivery('ENTREGUE', 'FINALIZADO')).toBe(true);
  });

  it('permite recusar oferta e aceitar outra entrega depois', () => {
    expect(canTransitionDelivery('OFERECIDA', 'RECUSADA')).toBe(true);
    expect(canTransitionDelivery('RECUSADA', 'OFERECIDA')).toBe(true);
  });

  it('rejeita transições inválidas', () => {
    expect(() => assertDeliveryTransition('ENTREGUE', 'ACEITA')).toThrow(
      'Transição de entrega inválida',
    );
  });
});
