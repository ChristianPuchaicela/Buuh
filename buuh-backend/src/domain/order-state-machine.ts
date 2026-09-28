import { OrderStatus } from './enums/app-enums';

/**
 * Máquina de estados del pedido (spec 014). Es la única fuente de verdad de
 * qué transiciones existen y qué efecto tienen en el stock. La aplica
 * OrderTransitionService; ningún caso de uso cambia `orders.status` por su cuenta.
 *
 * - RESERVE: la transición descuenta el stock de las prendas (se confirma el pago).
 * - NONE: no toca el stock.
 *
 * La prenda se aparta SOLO al confirmar el pago (admin aprueba o Deuna
 * confirma); crear el pedido o registrar el comprobante no retiene nada.
 */
export type StockEffect = 'RESERVE' | 'NONE';

export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, Partial<Record<OrderStatus, StockEffect>>>> = {
  [OrderStatus.PENDING_PAYMENT]: {
    [OrderStatus.VERIFYING_PAYMENT]: 'NONE', // cliente registra el comprobante
    [OrderStatus.PAID]: 'RESERVE', // Deuna confirma el cobro
    [OrderStatus.CANCELLED]: 'NONE', // admin, vencimiento o sin stock al confirmar
  },
  [OrderStatus.VERIFYING_PAYMENT]: {
    [OrderStatus.PAID]: 'RESERVE', // admin aprueba o Deuna confirma
    [OrderStatus.CANCELLED]: 'NONE', // admin rechaza o sin stock al confirmar
  },
  [OrderStatus.PAID]: { [OrderStatus.SHIPPED]: 'NONE' },
  [OrderStatus.SHIPPED]: { [OrderStatus.COMPLETED]: 'NONE' },
  [OrderStatus.COMPLETED]: {},
  [OrderStatus.CANCELLED]: {},
  // Obsoleto desde la spec 014: ninguna transición entra ni sale de aquí.
  [OrderStatus.WAITING_PROOF]: {},
};

/** Efecto de pasar de `from` a `to`, o null si la transición no existe. */
export function transitionEffect(from: OrderStatus, to: OrderStatus): StockEffect | null {
  return ORDER_TRANSITIONS[from]?.[to] ?? null;
}

/** Pedido abierto: cuenta para el límite de 1 por cliente. */
export const OPEN_ORDER_STATUSES: readonly OrderStatus[] = [OrderStatus.PENDING_PAYMENT, OrderStatus.VERIFYING_PAYMENT];

/** Estados desde los que un pago confirmado puede pasar el pedido a PAID. */
export const PAYABLE_ORDER_STATUSES: readonly OrderStatus[] = [OrderStatus.PENDING_PAYMENT, OrderStatus.VERIFYING_PAYMENT];

/** Horas tras las que un pedido sin pagar vence solo. */
export const UNPAID_ORDER_TTL_HOURS = 24;
