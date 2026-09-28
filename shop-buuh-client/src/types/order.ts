export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'WAITING_PROOF'
  | 'VERIFYING_PAYMENT'
  | 'PAID'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface ShippingAddress {
  full_name: string;
  email: string;
  phone: string;
  street_address: string;
  province: string;
  city: string;
  reference?: string;
  postal_code?: string;
}

export interface OrderItem {
  id: string;
  quantity: number;
  // DECIMAL serializado como string por el backend.
  price_at_moment: number | string;
  product?: {
    id?: string;
    name: string;
    brand: string;
    images_urls: string[];
    // Stock actual: indica si la prenda sigue disponible (spec 014).
    stock?: number;
  };
}

export interface PaymentEvidence {
  id?: string;
  s3_key?: string;
  s3_bucket?: string;
  user_note?: string;
  created_at?: string;
}

export interface PaymentInfo {
  id: string;
  amount: number | string;
  method: string;
  external_reference?: string;
  created_at?: string;
  evidence?: PaymentEvidence;
  // Spec 009: estado del pago y proveedor del cobro dinámico (Deuna).
  status?: PaymentStatus;
  provider?: string | null;
  paid_at?: string | null;
  // Spec 014: nota del admin y reembolsos.
  admin_note?: string | null;
  refunded_at?: string | null;
  // Solo en GET /pedidos?vista=pendientes (admin, spec 016): otros pedidos con el mismo comprobante.
  duplicate_reference_order_ids?: string[];
}

// REFUND_PENDING/REFUNDED: el dinero llegó pero el pedido no se pudo cumplir (spec 014).
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'EXPIRED' | 'FAILED' | 'REFUND_PENDING' | 'REFUNDED';

export type CancellationReason = 'ADMIN_CANCELLED' | 'PAYMENT_REJECTED' | 'OUT_OF_STOCK' | 'EXPIRED_UNPAID';

/** Por qué se canceló, en palabras del cliente (spec 014). */
export const CANCELLATION_LABELS: Record<CancellationReason, string> = {
  ADMIN_CANCELLED: 'Cancelado por Buuh',
  PAYMENT_REJECTED: 'No pudimos confirmar tu pago',
  OUT_OF_STOCK: 'La prenda se vendió antes de que se confirmara tu pago',
  EXPIRED_UNPAID: 'Venció: no recibimos el pago en 24 horas',
};

/** Pago con reembolso pendiente o hecho, si el pedido tiene uno. */
export function refundPayment(order: Pick<Order, 'payments'>): PaymentInfo | undefined {
  return order.payments?.find((p) => p.status === 'REFUND_PENDING' || p.status === 'REFUNDED');
}

/** Prendas del pedido que ya no tienen stock suficiente (spec 014). */
export function unavailableItems(order: Pick<Order, 'items'>): OrderItem[] {
  return order.items.filter((item) => typeof item.product?.stock === 'number' && item.product.stock < item.quantity);
}

/** Pago Deuna confirmado automáticamente por el proveedor (spec 009), si existe. */
export function autoConfirmedDeunaPayment(order: Pick<Order, 'payments'>): PaymentInfo | undefined {
  return order.payments?.find((p) => p.method === 'DEUNA' && p.status === 'APPROVED');
}

export interface Order {
  id: string;
  status: OrderStatus;
  total_amount: number | string;
  subtotal: number | string;
  shipping_cost: number | string;
  items: OrderItem[];
  shipping_address_snapshot: ShippingAddress;
  created_at: string;
  tracking_number?: string | null;
  // Spec 014: motivo de cancelación (lo ve el cliente) y si el stock está apartado.
  cancellation_reason?: CancellationReason | null;
  cancellation_note?: string | null;
  cancelled_at?: string | null;
  stock_reserved?: boolean;
  user?: {
    full_name: string;
    email: string;
    phone?: string;
  };
  payments?: PaymentInfo[];
}
