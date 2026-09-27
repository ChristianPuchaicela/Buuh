import { FAKE_SIGNATURE_HEADER, FakeDeunaGateway } from './fake-deuna.gateway';
import { InvalidWebhookPayloadError, InvalidWebhookSignatureError } from '../../application/ports/payment-gateway.port';
import { createPaymentGateway } from './payment-gateway.factory';

describe('FakeDeunaGateway', () => {
  const gateway = new FakeDeunaGateway('secreto-de-prueba', 15);
  const body = JSON.stringify({ reference: 'fake_1', status: 'APPROVED', amount: 33.49, currency: 'USD', paid_at: null });

  it('creates a charge with a data: QR image, a unique reference and a future expiry', async () => {
    const charge = await gateway.createCharge({ orderId: 'o1', amount: 33.49, currency: 'USD', description: 'x' });
    expect(charge.providerReference).toMatch(/^fake_/);
    expect(charge.qrImage.startsWith('data:image/svg+xml;base64,')).toBe(true);
    expect(charge.expiresAt.getTime()).toBeGreaterThan(Date.now());
    const other = await gateway.createCharge({ orderId: 'o1', amount: 1, currency: 'USD', description: 'x' });
    expect(other.providerReference).not.toBe(charge.providerReference);
  });

  it('accepts a webhook signed with the shared secret', () => {
    const event = gateway.parseWebhook(Buffer.from(body), { [FAKE_SIGNATURE_HEADER]: gateway.sign(body) });
    expect(event).toMatchObject({ providerReference: 'fake_1', status: 'APPROVED', amount: 33.49, currency: 'USD' });
  });

  it('rejects a missing or wrong signature', () => {
    expect(() => gateway.parseWebhook(Buffer.from(body), {})).toThrow(InvalidWebhookSignatureError);
    const forged = new FakeDeunaGateway('otro-secreto').sign(body);
    expect(() => gateway.parseWebhook(Buffer.from(body), { [FAKE_SIGNATURE_HEADER]: forged })).toThrow(
      InvalidWebhookSignatureError,
    );
  });

  it('rejects a body that was modified after signing', () => {
    const signature = gateway.sign(body);
    const tampered = body.replace('33.49', '0.01');
    expect(() => gateway.parseWebhook(Buffer.from(tampered), { [FAKE_SIGNATURE_HEADER]: signature })).toThrow(
      InvalidWebhookSignatureError,
    );
  });

  it('rejects a correctly signed but malformed payload', () => {
    const bad = JSON.stringify({ reference: 'fake_1', status: 'MAYBE' });
    expect(() => gateway.parseWebhook(Buffer.from(bad), { [FAKE_SIGNATURE_HEADER]: gateway.sign(bad) })).toThrow(
      InvalidWebhookPayloadError,
    );
  });
});

describe('createPaymentGateway', () => {
  it('returns null (dynamic Deuna disabled) when PAYMENT_PROVIDER is not set', () => {
    expect(createPaymentGateway({})).toBeNull();
    expect(createPaymentGateway({ PAYMENT_PROVIDER: '  ' })).toBeNull();
  });

  it('returns the fake gateway outside production', () => {
    expect(createPaymentGateway({ PAYMENT_PROVIDER: 'fake', NODE_ENV: 'development' })).toBeInstanceOf(FakeDeunaGateway);
  });

  it('refuses the fake gateway in production, so the backend does not start', () => {
    expect(() => createPaymentGateway({ PAYMENT_PROVIDER: 'fake', NODE_ENV: 'production' })).toThrow(/producción/);
  });

  it('fails loudly on an unknown provider', () => {
    expect(() => createPaymentGateway({ PAYMENT_PROVIDER: 'pagomedios' })).toThrow(/no soportado/);
  });
});
