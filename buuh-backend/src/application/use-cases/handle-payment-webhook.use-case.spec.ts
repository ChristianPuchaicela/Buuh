import { BadRequestException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { HandlePaymentWebhookUseCase } from './handle-payment-webhook.use-case';
import { FAKE_SIGNATURE_HEADER, FakeDeunaGateway } from '../../infrastructure/payment-gateways/fake-deuna.gateway';
import { OrderStatus, PaymentEventType, PaymentStatus } from '../../domain/enums/app-enums';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { Order } from '../../infrastructure/database/entities/order.entity';

function buildManager() {
  return {
    findOne: jest.fn(),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    create: jest.fn((_entity, data) => data),
    save: jest.fn((_entity, data) => Promise.resolve(data)),
  };
}

describe('HandlePaymentWebhookUseCase', () => {
  const gateway = new FakeDeunaGateway('secreto-de-prueba');
  let manager: ReturnType<typeof buildManager>;
  let queryRunner: any;
  let dataSource: any;
  let useCase: HandlePaymentWebhookUseCase;
  let transitions: { confirmPayment: jest.Mock };

  const pendingPayment = (overrides: Partial<Record<string, unknown>> = {}) => ({
    id: 'pay-1',
    status: PaymentStatus.PENDING,
    amount: '33.49',
    provider: 'fake',
    external_reference: 'fake_ref',
    order: { id: 'order-1' },
    ...overrides,
  });

  const signed = (payload: Record<string, unknown>) => {
    const body = JSON.stringify({ reference: 'fake_ref', status: 'APPROVED', amount: 33.49, currency: 'USD', paid_at: null, ...payload });
    return { raw: Buffer.from(body), headers: { [FAKE_SIGNATURE_HEADER]: gateway.sign(body) } };
  };

  const recordedTypes = () =>
    manager.save.mock.calls.filter(([entity]) => entity?.name === 'PaymentEvent').map(([, data]) => data.type);

  beforeEach(() => {
    manager = buildManager();
    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager,
    };
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner), manager };
    transitions = { confirmPayment: jest.fn().mockResolvedValue('PAID') };
    useCase = new HandlePaymentWebhookUseCase(dataSource, transitions as any, gateway);
  });

  it('returns 503 when no payment provider is configured', async () => {
    const disabled = new HandlePaymentWebhookUseCase(dataSource, transitions as any, null);
    const { raw, headers } = signed({});
    await expect(disabled.handle(raw, headers)).rejects.toThrow(ServiceUnavailableException);
  });

  it('rejects an invalid signature with 401, records it and changes nothing', async () => {
    const { raw } = signed({});
    await expect(useCase.handle(raw, { [FAKE_SIGNATURE_HEADER]: 'deadbeef' })).rejects.toThrow(UnauthorizedException);
    expect(manager.update).not.toHaveBeenCalled();
    expect(recordedTypes()).toEqual([PaymentEventType.INVALID_SIGNATURE]);
  });

  it('rejects a signed but unparseable payload with 400', async () => {
    const body = 'no-es-json';
    await expect(
      useCase.handle(Buffer.from(body), { [FAKE_SIGNATURE_HEADER]: gateway.sign(body) }),
    ).rejects.toThrow(BadRequestException);
  });

  it('confirms: payment APPROVED with paid_at and the order is confirmed (stock reserved) from PENDING or VERIFYING', async () => {
    manager.findOne.mockResolvedValueOnce(pendingPayment());
    const { raw, headers } = signed({ paid_at: '2026-09-27T20:00:00Z' });

    await expect(useCase.handle(raw, headers)).resolves.toEqual({ result: PaymentEventType.CONFIRMED });

    const [paymentCall] = manager.update.mock.calls;
    expect(paymentCall[0]).toBe(Payment);
    expect(paymentCall[2]).toMatchObject({ status: PaymentStatus.APPROVED });
    expect(paymentCall[2].paid_at).toEqual(new Date('2026-09-27T20:00:00Z'));
    expect(manager.update).toHaveBeenCalledTimes(1);
    expect(transitions.confirmPayment).toHaveBeenCalledWith(manager, 'order-1', [
      OrderStatus.PENDING_PAYMENT,
      OrderStatus.VERIFYING_PAYMENT,
    ]);
    expect(recordedTypes()).toEqual([PaymentEventType.CONFIRMED]);
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
  });

  it('is idempotent: a repeated webhook for an approved payment changes nothing', async () => {
    manager.findOne.mockResolvedValueOnce(pendingPayment({ status: PaymentStatus.APPROVED }));
    const { raw, headers } = signed({});

    await expect(useCase.handle(raw, headers)).resolves.toEqual({ result: PaymentEventType.DUPLICATE });
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('treats a lost race (conditional update affected 0 rows) as duplicate', async () => {
    manager.findOne.mockResolvedValueOnce(pendingPayment());
    manager.update.mockResolvedValueOnce({ affected: 0 });
    const { raw, headers } = signed({});

    await expect(useCase.handle(raw, headers)).resolves.toEqual({ result: PaymentEventType.DUPLICATE });
    expect(manager.update).toHaveBeenCalledTimes(1);
    expect(transitions.confirmPayment).not.toHaveBeenCalled(); // no llega a tocar la orden
  });

  it('money received but the piece is sold out: payment REFUND_PENDING and PAID_WITHOUT_STOCK', async () => {
    manager.findOne.mockResolvedValueOnce(pendingPayment());
    transitions.confirmPayment.mockResolvedValue('OUT_OF_STOCK');

    await expect(useCase.handle(signed({}).raw, signed({}).headers)).resolves.toEqual({
      result: PaymentEventType.PAID_WITHOUT_STOCK,
    });
    expect(manager.update).toHaveBeenLastCalledWith(Payment, { id: 'pay-1' }, { status: PaymentStatus.REFUND_PENDING });
  });

  it('does not mark the order paid when the amount differs', async () => {
    manager.findOne.mockResolvedValueOnce(pendingPayment());
    const { raw, headers } = signed({ amount: 1.0 });

    await expect(useCase.handle(raw, headers)).resolves.toEqual({ result: PaymentEventType.AMOUNT_MISMATCH });
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('does not mark the order paid when the currency is not USD', async () => {
    manager.findOne.mockResolvedValueOnce(pendingPayment());
    const { raw, headers } = signed({ currency: 'EUR' });

    await expect(useCase.handle(raw, headers)).resolves.toEqual({ result: PaymentEventType.AMOUNT_MISMATCH });
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('records an unknown reference without failing (200)', async () => {
    manager.findOne.mockResolvedValueOnce(null);
    const { raw, headers } = signed({});

    await expect(useCase.handle(raw, headers)).resolves.toEqual({ result: PaymentEventType.UNKNOWN_REFERENCE });
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('flags money received on a cancelled order and leaves the payment for refund', async () => {
    manager.findOne
      .mockResolvedValueOnce(pendingPayment())
      .mockResolvedValueOnce({ id: 'order-1', status: OrderStatus.CANCELLED });
    transitions.confirmPayment.mockResolvedValue('STATE_CHANGED');

    await expect(useCase.handle(signed({}).raw, signed({}).headers)).resolves.toEqual({
      result: PaymentEventType.PAID_ON_CANCELLED_ORDER,
    });
    expect(manager.update).toHaveBeenLastCalledWith(Payment, { id: 'pay-1' }, { status: PaymentStatus.REFUND_PENDING });
  });

  it('flags a payment on an order already paid by another method (double payment → refund)', async () => {
    manager.findOne
      .mockResolvedValueOnce(pendingPayment())
      .mockResolvedValueOnce({ id: 'order-1', status: OrderStatus.PAID });
    transitions.confirmPayment.mockResolvedValue('STATE_CHANGED');

    await expect(useCase.handle(signed({}).raw, signed({}).headers)).resolves.toEqual({
      result: PaymentEventType.ORDER_ALREADY_PAID,
    });
    expect(manager.update).toHaveBeenLastCalledWith(Payment, { id: 'pay-1' }, { status: PaymentStatus.REFUND_PENDING });
  });

  it('marks the payment FAILED when the provider reports a failed payment', async () => {
    manager.findOne.mockResolvedValueOnce(pendingPayment());
    const { raw, headers } = signed({ status: 'FAILED' });

    await expect(useCase.handle(raw, headers)).resolves.toEqual({ result: PaymentEventType.NOT_APPROVED });
    expect(manager.update).toHaveBeenCalledWith(
      Payment,
      { id: 'pay-1', status: PaymentStatus.PENDING },
      { status: PaymentStatus.FAILED },
    );
    expect(manager.update).toHaveBeenCalledTimes(1); // la orden no se toca
  });

  it('rolls back the transaction if saving fails', async () => {
    manager.findOne.mockResolvedValueOnce(pendingPayment());
    manager.update.mockRejectedValueOnce(new Error('db caída'));

    await expect(useCase.handle(signed({}).raw, signed({}).headers)).rejects.toThrow('db caída');
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });
});
