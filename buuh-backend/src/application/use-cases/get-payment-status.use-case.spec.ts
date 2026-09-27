import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { GetPaymentStatusUseCase } from './get-payment-status.use-case';
import { OrderStatus, PaymentStatus, UserRole } from '../../domain/enums/app-enums';

describe('GetPaymentStatusUseCase', () => {
  let manager: { findOne: jest.Mock; update: jest.Mock };
  let webhook: { applyEvent: jest.Mock };
  let gateway: { provider: string; getChargeStatus: jest.Mock };
  let useCase: GetPaymentStatusUseCase;

  const payment = (overrides: Record<string, unknown> = {}) => ({
    id: 'pay-1',
    status: PaymentStatus.PENDING,
    provider: 'fake',
    external_reference: 'fake_ref',
    created_at: new Date(),
    expires_at: new Date(Date.now() + 10 * 60_000),
    order: { id: 'order-1', status: OrderStatus.PENDING_PAYMENT, user: { id: 'user-1' } },
    ...overrides,
  });

  beforeEach(() => {
    manager = { findOne: jest.fn(), update: jest.fn().mockResolvedValue({ affected: 1 }) };
    webhook = { applyEvent: jest.fn() };
    gateway = { provider: 'fake', getChargeStatus: jest.fn().mockResolvedValue(null) };
    useCase = new GetPaymentStatusUseCase({ manager } as any, webhook as any, gateway as any);
  });

  it('returns 404 for an unknown payment', async () => {
    manager.findOne.mockResolvedValue(null);
    await expect(useCase.execute('pay-1', { id: 'user-1', role: UserRole.CUSTOMER })).rejects.toThrow(NotFoundException);
  });

  it('returns 403 to a user who does not own the order (IDOR)', async () => {
    manager.findOne.mockResolvedValue(payment());
    await expect(useCase.execute('pay-1', { id: 'intruder', role: UserRole.CUSTOMER })).rejects.toThrow(ForbiddenException);
  });

  it('lets an admin read any payment', async () => {
    manager.findOne.mockResolvedValue(payment());
    await expect(useCase.execute('pay-1', { id: 'admin-1', role: UserRole.ADMIN })).resolves.toMatchObject({
      payment_id: 'pay-1',
      status: PaymentStatus.PENDING,
      order_status: OrderStatus.PENDING_PAYMENT,
    });
  });

  it('marks an expired pending charge as EXPIRED', async () => {
    manager.findOne.mockResolvedValue(payment({ expires_at: new Date(Date.now() - 1000) }));

    const res = await useCase.execute('pay-1', { id: 'user-1', role: UserRole.CUSTOMER });

    expect(res.status).toBe(PaymentStatus.EXPIRED);
    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'pay-1', status: PaymentStatus.PENDING },
      { status: PaymentStatus.EXPIRED },
    );
  });

  it('does not ask the provider while the charge is younger than 60 s', async () => {
    manager.findOne.mockResolvedValue(payment());
    await useCase.execute('pay-1', { id: 'user-1', role: UserRole.CUSTOMER });
    expect(gateway.getChargeStatus).not.toHaveBeenCalled();
  });

  it('reconciles with the provider when the webhook is late, at most every 15 s', async () => {
    const old = payment({ created_at: new Date(Date.now() - 120_000) });
    manager.findOne.mockResolvedValue(old);
    const event = { providerReference: 'fake_ref', status: 'APPROVED', amount: 33.49, currency: 'USD', paidAt: null, sanitizedPayload: {} };
    gateway.getChargeStatus.mockResolvedValue(event);

    await useCase.execute('pay-1', { id: 'user-1', role: UserRole.CUSTOMER });
    await useCase.execute('pay-1', { id: 'user-1', role: UserRole.CUSTOMER });

    expect(gateway.getChargeStatus).toHaveBeenCalledTimes(1);
    expect(webhook.applyEvent).toHaveBeenCalledWith(event);
  });
});
