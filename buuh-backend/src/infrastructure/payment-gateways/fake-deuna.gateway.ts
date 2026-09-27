import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import {
  CreateChargeInput,
  CreateChargeResult,
  InvalidWebhookPayloadError,
  InvalidWebhookSignatureError,
  PaymentGateway,
  ProviderPaymentEvent,
  ProviderPaymentStatus,
} from '../../application/ports/payment-gateway.port';

export const FAKE_SIGNATURE_HEADER = 'x-fake-deuna-signature';

const VALID_STATUSES: ProviderPaymentStatus[] = ['APPROVED', 'FAILED', 'EXPIRED'];

export interface FakeWebhookPayload {
  reference: string;
  status: ProviderPaymentStatus;
  amount: number;
  currency: string;
  paid_at: string | null;
}

/**
 * Pasarela Deuna SIMULADA (spec 009). Solo para desarrollo y tests: el módulo
 * se niega a usarla en producción. Imita el contrato de un proveedor real:
 * crea cobros con QR y vencimiento, y firma sus webhooks con HMAC-SHA256.
 */
export class FakeDeunaGateway implements PaymentGateway {
  readonly provider = 'fake';

  constructor(
    private readonly webhookSecret: string,
    private readonly chargeTtlMinutes = 15,
  ) {}

  async createCharge(input: CreateChargeInput): Promise<CreateChargeResult> {
    const providerReference = `fake_${randomUUID()}`;
    return {
      providerReference,
      qrImage: this.placeholderQr(input.amount),
      deeplink: null,
      expiresAt: new Date(Date.now() + this.chargeTtlMinutes * 60_000),
    };
  }

  parseWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): ProviderPaymentEvent {
    const received = headers[FAKE_SIGNATURE_HEADER];
    if (typeof received !== 'string' || !this.isValidSignature(rawBody, received)) {
      throw new InvalidWebhookSignatureError();
    }

    let payload: FakeWebhookPayload;
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new InvalidWebhookPayloadError('El body no es JSON');
    }

    if (
      !payload ||
      typeof payload.reference !== 'string' ||
      !VALID_STATUSES.includes(payload.status) ||
      typeof payload.amount !== 'number' ||
      typeof payload.currency !== 'string'
    ) {
      throw new InvalidWebhookPayloadError();
    }

    return {
      providerReference: payload.reference,
      status: payload.status,
      amount: payload.amount,
      currency: payload.currency,
      paidAt: payload.paid_at ? new Date(payload.paid_at) : null,
      // El simulado no trae datos del pagador; se guarda tal cual.
      sanitizedPayload: {
        reference: payload.reference,
        status: payload.status,
        amount: payload.amount,
        currency: payload.currency,
        paid_at: payload.paid_at,
      },
    };
  }

  async getChargeStatus(): Promise<ProviderPaymentEvent | null> {
    // El simulado solo confirma por webhook (ver simulate-webhook en dev).
    return null;
  }

  /** Firma un body como lo haría el proveedor (usado por la simulación en dev y los tests). */
  sign(rawBody: string | Buffer): string {
    return createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
  }

  private isValidSignature(rawBody: Buffer, received: string): boolean {
    const expected = Buffer.from(this.sign(rawBody), 'hex');
    const got = Buffer.from(received, 'hex');
    return got.length === expected.length && timingSafeEqual(got, expected);
  }

  /** QR de mentira (SVG) para que la UI tenga una imagen que mostrar. */
  private placeholderQr(amount: number): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
<rect width="240" height="240" fill="#fff"/><rect x="8" y="8" width="224" height="224" fill="none" stroke="#000" stroke-width="4" stroke-dasharray="10 6"/>
<text x="120" y="100" font-family="Arial" font-size="20" font-weight="bold" text-anchor="middle">QR DE PRUEBA</text>
<text x="120" y="132" font-family="Arial" font-size="16" text-anchor="middle">Deuna simulado</text>
<text x="120" y="164" font-family="Arial" font-size="22" text-anchor="middle">$${amount.toFixed(2)}</text></svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  }
}
