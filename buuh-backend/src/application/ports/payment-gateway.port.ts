/**
 * Puerto de pasarela de cobro dinámico (spec 009). Los casos de uso solo
 * conocen esta interfaz; cada proveedor (simulado, Pagomedios, Payválida, Deuna
 * directo) es un adaptador en infrastructure/payment-gateways.
 */
export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface CreateChargeInput {
  orderId: string;
  /** Monto en USD, calculado en servidor a partir de la orden. */
  amount: number;
  currency: 'USD';
  description: string;
}

export interface CreateChargeResult {
  /** Identificador del cobro en el proveedor: clave para casar el webhook. */
  providerReference: string;
  /** Imagen del QR como URL `data:` o `https:` (el frontend no genera QR). */
  qrImage: string;
  /** Enlace que abre la app Deuna con el cobro (null si el proveedor no lo da). */
  deeplink: string | null;
  expiresAt: Date;
}

export type ProviderPaymentStatus = 'APPROVED' | 'FAILED' | 'EXPIRED';

/** Notificación del proveedor ya verificada y traducida a términos de Buuh. */
export interface ProviderPaymentEvent {
  providerReference: string;
  status: ProviderPaymentStatus;
  amount: number;
  currency: string;
  paidAt: Date | null;
  /** Payload para auditoría, SIN datos personales del pagador ni tokens. */
  sanitizedPayload: Record<string, unknown>;
}

/** Firma del webhook ausente o inválida. */
export class InvalidWebhookSignatureError extends Error {
  constructor(message = 'Firma del webhook inválida') {
    super(message);
    this.name = 'InvalidWebhookSignatureError';
  }
}

/** Payload del webhook con firma válida pero que no se puede interpretar. */
export class InvalidWebhookPayloadError extends Error {
  constructor(message = 'Payload del webhook inválido') {
    super(message);
    this.name = 'InvalidWebhookPayloadError';
  }
}

export interface PaymentGateway {
  /** Nombre corto que se guarda en payments.provider ('fake', 'pagomedios', ...). */
  readonly provider: string;

  createCharge(input: CreateChargeInput): Promise<CreateChargeResult>;

  /**
   * Verifica la firma y traduce el webhook. Lanza InvalidWebhookSignatureError
   * o InvalidWebhookPayloadError; nunca devuelve un evento sin verificar.
   */
  parseWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): ProviderPaymentEvent;

  /**
   * Consulta activa del estado (conciliación cuando el webhook no llega).
   * null si el cobro sigue pendiente o el proveedor no lo soporta.
   */
  getChargeStatus(providerReference: string): Promise<ProviderPaymentEvent | null>;
}
