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
  status?: 'PENDING' | 'APPROVED' | 'EXPIRED' | 'FAILED';
  provider?: string | null;
  paid_at?: string | null;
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
  user?: {
    full_name: string;
    email: string;
    phone?: string;
  };
  payments?: PaymentInfo[];
}
