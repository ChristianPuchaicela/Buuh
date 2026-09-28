import { unavailableItems, type Order, type OrderItem, type PaymentInfo } from '@/types/order';

// Avisos para el admin sobre pedidos en verificación (spec 014). Se calculan
// con el listado completo que ya carga el panel; no requieren endpoints.

const STALE_MS = 24 * 3600_000;

/** Número de comprobante comparable: sin espacios ni guiones, en mayúsculas. */
export function normalizeReference(reference: string | null | undefined): string {
  return (reference ?? '').replace(/[\s-]/g, '').toUpperCase();
}

/** Pago manual que el admin tiene que revisar (el más reciente en PENDING). */
export function pendingManualPayment(order: Pick<Order, 'payments'>): PaymentInfo | undefined {
  return [...(order.payments ?? [])]
    .filter((p) => p.status === 'PENDING' && p.method !== 'DEUNA')
    .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())[0];
}

const productId = (item: OrderItem) => item.product?.id;

export interface VerificationWarnings {
  /** Ids de otros pedidos con el mismo número de comprobante (en todo el historial). */
  duplicateReferenceOrderIds: string[];
  /** Prendas que ya no tienen stock suficiente: aprobar dejaría un reembolso. */
  unavailable: OrderItem[];
  /** Otros pedidos en verificación con alguna prenda en común. */
  competingOrders: { order: Order; registeredFirst: boolean }[];
  /** Más de 24 h esperando la revisión. */
  stale: boolean;
}

export function verificationWarnings(order: Order, allOrders: Order[], now = Date.now()): VerificationWarnings {
  const payment = pendingManualPayment(order);
  const reference = normalizeReference(payment?.external_reference);
  const registeredAt = payment?.created_at ? new Date(payment.created_at).getTime() : null;
  const others = allOrders.filter((o) => o.id !== order.id);

  // El backend los calcula sobre TODOS los pedidos (spec 016): el panel ya no
  // descarga el historial completo. Si no viene el dato, se compara con lo cargado.
  const duplicateReferenceOrderIds =
    payment?.duplicate_reference_order_ids ??
    (reference
      ? others.filter((o) => o.payments?.some((p) => normalizeReference(p.external_reference) === reference)).map((o) => o.id)
      : []);

  const productIds = new Set(order.items.map(productId).filter(Boolean));
  const competingOrders = others
    .filter((o) => o.status === 'VERIFYING_PAYMENT' && o.items.some((item) => productIds.has(productId(item))))
    .map((o) => {
      const theirs = pendingManualPayment(o)?.created_at;
      const theirTime = theirs ? new Date(theirs).getTime() : Infinity;
      return { order: o, registeredFirst: registeredAt !== null && theirTime < registeredAt };
    });

  return {
    duplicateReferenceOrderIds,
    unavailable: unavailableItems(order),
    competingOrders,
    stale: registeredAt !== null && now - registeredAt > STALE_MS,
  };
}

export function hasWarnings(w: VerificationWarnings): boolean {
  return w.duplicateReferenceOrderIds.length > 0 || w.unavailable.length > 0 || w.competingOrders.length > 0 || w.stale;
}

/** Pedidos cuyo pago hay que devolver. */
export function refundPendingOrders(orders: Order[]): Order[] {
  return orders.filter((o) => o.payments?.some((p) => p.status === 'REFUND_PENDING'));
}

export const shortOrderId = (id: string) => id.slice(0, 8).toUpperCase();
