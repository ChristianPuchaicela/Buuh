export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  ADMIN = 'ADMIN',
}

export enum OrderStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  WAITING_PROOF = 'WAITING_PROOF',
  VERIFYING_PAYMENT = 'VERIFYING_PAYMENT',
  PAID = 'PAID',
  SHIPPED = 'SHIPPED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

// Por qué se canceló un pedido (spec 014). El cliente ve el motivo.
export enum CancellationReason {
  ADMIN_CANCELLED = 'ADMIN_CANCELLED',
  PAYMENT_REJECTED = 'PAYMENT_REJECTED',
  OUT_OF_STOCK = 'OUT_OF_STOCK',
  EXPIRED_UNPAID = 'EXPIRED_UNPAID',
}

export enum PaymentMethod {
  CREDIT_CARD = 'CREDIT_CARD',
  BANK_TRANSFER = 'BANK_TRANSFER',
  DEUNA = 'DEUNA',
}

// Estado del pago en sí (independiente del estado de la orden). Spec 009.
export enum PaymentStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  EXPIRED = 'EXPIRED',
  FAILED = 'FAILED',
  // El dinero llegó pero la orden no se pudo cumplir (sin stock o ya cancelada):
  // hay que devolverlo. Spec 014.
  REFUND_PENDING = 'REFUND_PENDING',
  REFUNDED = 'REFUNDED',
}

// Qué pasó con cada notificación (webhook) del proveedor de pagos. Spec 009.
export enum PaymentEventType {
  CONFIRMED = 'CONFIRMED',
  DUPLICATE = 'DUPLICATE',
  NOT_APPROVED = 'NOT_APPROVED',
  UNKNOWN_REFERENCE = 'UNKNOWN_REFERENCE',
  AMOUNT_MISMATCH = 'AMOUNT_MISMATCH',
  PAID_ON_CANCELLED_ORDER = 'PAID_ON_CANCELLED_ORDER',
  ORDER_ALREADY_PAID = 'ORDER_ALREADY_PAID',
  PAID_WITHOUT_STOCK = 'PAID_WITHOUT_STOCK',
  INVALID_SIGNATURE = 'INVALID_SIGNATURE',
}

export enum AuditAction {
  LOGIN_FAILED = 'LOGIN_FAILED',
  ADMIN_ACTION = 'ADMIN_ACTION',
  SENSITIVE_DATA_CHANGE = 'SENSITIVE_DATA_CHANGE',
  ORDER_STATUS_CHANGE = 'ORDER_STATUS_CHANGE',
}

export enum ProductGender {
  MASCULINO = 'MASCULINO',
  FEMENINO = 'FEMENINO',
  UNISEX = 'UNISEX'
}