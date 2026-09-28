import { ORDER_TRANSITIONS, transitionEffect } from './order-state-machine';
import { OrderStatus } from './enums/app-enums';

describe('Order state machine (spec 014)', () => {
  const all = Object.values(OrderStatus);
  const edges = all.flatMap((from) => all.filter((to) => transitionEffect(from, to) !== null).map((to) => [from, to] as const));

  it('stock is reserved only when a payment is confirmed (→ PAID)', () => {
    const reserving = edges.filter(([from, to]) => transitionEffect(from, to) === 'RESERVE');
    expect(reserving).toEqual([
      [OrderStatus.PENDING_PAYMENT, OrderStatus.PAID],
      [OrderStatus.VERIFYING_PAYMENT, OrderStatus.PAID],
    ]);
  });

  it('registering a receipt does not reserve stock', () => {
    expect(transitionEffect(OrderStatus.PENDING_PAYMENT, OrderStatus.VERIFYING_PAYMENT)).toBe('NONE');
  });

  it('CANCELLED and COMPLETED are final; WAITING_PROOF is unreachable and dead', () => {
    expect(ORDER_TRANSITIONS[OrderStatus.CANCELLED]).toEqual({});
    expect(ORDER_TRANSITIONS[OrderStatus.COMPLETED]).toEqual({});
    expect(ORDER_TRANSITIONS[OrderStatus.WAITING_PROOF]).toEqual({});
    expect(edges.some(([, to]) => to === OrderStatus.WAITING_PROOF)).toBe(false);
  });

  it('a paid order cannot be cancelled or go back (out of scope of spec 014)', () => {
    expect(transitionEffect(OrderStatus.PAID, OrderStatus.CANCELLED)).toBeNull();
    expect(transitionEffect(OrderStatus.PAID, OrderStatus.VERIFYING_PAYMENT)).toBeNull();
    expect(transitionEffect(OrderStatus.SHIPPED, OrderStatus.PAID)).toBeNull();
  });
});
