import { PaymentGateway } from '../../application/ports/payment-gateway.port';
import { FakeDeunaGateway } from './fake-deuna.gateway';

export interface PaymentGatewayEnv {
  PAYMENT_PROVIDER?: string;
  NODE_ENV?: string;
  FAKE_DEUNA_WEBHOOK_SECRET?: string;
  DEUNA_CHARGE_TTL_MINUTES?: string;
}

// Solo sirve para el simulado, que nunca corre en producción.
const DEV_ONLY_FAKE_SECRET = 'dev-only-fake-deuna-secret';

/**
 * Elige la pasarela de cobro dinámico según PAYMENT_PROVIDER (spec 009, ajuste 1):
 * - sin valor → null: cobro dinámico desactivado (queda la Fase 0, QR estático).
 * - 'fake' → FakeDeunaGateway; PROHIBIDO en producción (el backend no arranca).
 * - otro valor → error: proveedor no implementado todavía (ver D1).
 */
export function createPaymentGateway(env: PaymentGatewayEnv): PaymentGateway | null {
  const provider = (env.PAYMENT_PROVIDER || '').trim().toLowerCase();
  if (!provider) return null;

  const ttl = Number(env.DEUNA_CHARGE_TTL_MINUTES) || 15;

  switch (provider) {
    case 'fake':
      if (env.NODE_ENV === 'production') {
        throw new Error('PAYMENT_PROVIDER=fake no está permitido en producción (spec 009).');
      }
      return new FakeDeunaGateway(env.FAKE_DEUNA_WEBHOOK_SECRET || DEV_ONLY_FAKE_SECRET, ttl);
    default:
      throw new Error(`PAYMENT_PROVIDER no soportado: "${provider}". Proveedores disponibles: fake.`);
  }
}
