import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CreateDeunaPaymentUseCase } from './create-deuna-payment.use-case';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../domain/enums/app-enums';
import { Order } from '../../infrastructure/database/entities/order.entity';

describe('CreateDeunaPaymentUseCase', () => {
  let manager: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let gateway: { provider: string; createCharge: jest.Mock };
  let useCase: CreateDeunaPaymentUseCase;

  const order = (overrides: Record<string, unknown> = {}) => ({
    id: 'order-1',
    status: OrderStatus.PENDING_PAYMENT,
    total_amount: '33.49',
    user: { id: 'user-1' },
    ...overrides,
  });

  beforeEach(() => {
    manager = {
      findOne: jest.fn(),
      create: jest.fn((_entity, data) => ({ id: 'pay-new', ...data })),
      save: jest.fn((_entity, data) => Promise.resolve(data)),
    };
    gateway = {
      provider: 'fake',
      createCharge: jest.fn().mockResolvedValue({
        providerReference: 'fake_abc',
        qrImage: 'data:image/svg+xml;base64,AAA',
        deeplink: null,
        expiresAt: new Date('2030-01-01T00:00:00Z'),
      }),
    };
    useCase = new CreateDeunaPaymentUseCase({ manager } as any, gateway as any);
  });

  it('returns 503 when dynamic Deuna is disabled', async () => {
    const disabled = new CreateDeunaPaymentUseCase({ manager } as any, null);
    await expect(disabled.execute('order-1', 'user-1')).rejects.toThrow(ServiceUnavailableException);
  });

  it('returns 404 when the order does not exist', async () => {
    manager.findOne.mockResolvedValueOnce(null);
    await expect(useCase.execute('order-1', 'user-1')).rejects.toThrow(NotFoundException);
  });

  it('returns 403 when the order belongs to another user (IDOR)', async () => {
    manager.findOne.mockResolvedValueOnce(order({ user: { id: 'owner' } }));
    await expect(useCase.execute('order-1', 'intruder')).rejects.toThrow(ForbiddenException);
    expect(gateway.createCharge).not.toHaveBeenCalled();
  });

  it('returns 409 when the order is not pending payment', async () => {
    manager.findOne.mockResolvedValueOnce(order({ status: OrderStatus.PAID }));
    await expect(useCase.execute('order-1', 'user-1')).rejects.toThrow(ConflictException);
    expect(gateway.createCharge).not.toHaveBeenCalled();
  });

  it('creates a charge using the amount from the database, never from the client', async () => {
    manager.findOne.mockResolvedValueOnce(order()).mockResolvedValueOnce(null); // sin cobro vigente

    const res = await useCase.execute('order-1', 'user-1');

    expect(gateway.createCharge).toHaveBeenCalledWith(expect.objectContaining({ orderId: 'order-1', amount: 33.49, currency: 'USD' }));
    expect(manager.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        method: PaymentMethod.DEUNA,
        status: PaymentStatus.PENDING,
        provider: 'fake',
        external_reference: 'fake_abc',
        amount: 33.49,
      }),
    );
    expect(res).toMatchObject({ amount: '33.49', currency: 'USD', qr_image: 'data:image/svg+xml;base64,AAA', reused: false });
  });

  it('reuses the current pending charge instead of creating another', async () => {
    manager.findOne.mockResolvedValueOnce(order()).mockResolvedValueOnce({
      id: 'pay-existing',
      amount: '33.49',
      status: PaymentStatus.PENDING,
      provider: 'fake',
      external_reference: 'fake_old',
      expires_at: new Date('2030-01-01T00:00:00Z'),
      qr_payload: 'data:image/svg+xml;base64,OLD',
      deeplink: null,
    });

    const res = await useCase.execute('order-1', 'user-1');

    expect(gateway.createCharge).not.toHaveBeenCalled();
    expect(res).toMatchObject({ payment_id: 'pay-existing', reused: true, qr_image: 'data:image/svg+xml;base64,OLD' });
  });

  it('returns 502 when the provider fails and saves nothing', async () => {
    manager.findOne.mockResolvedValueOnce(order()).mockResolvedValueOnce(null);
    gateway.createCharge.mockRejectedValueOnce(new Error('timeout'));

    await expect(useCase.execute('order-1', 'user-1')).rejects.toThrow(BadGatewayException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('looks up the order with its owner', async () => {
    manager.findOne.mockResolvedValueOnce(order()).mockResolvedValueOnce(null);
    await useCase.execute('order-1', 'user-1');
    expect(manager.findOne).toHaveBeenNthCalledWith(1, Order, { where: { id: 'order-1' }, relations: ['user'] });
  });
});
