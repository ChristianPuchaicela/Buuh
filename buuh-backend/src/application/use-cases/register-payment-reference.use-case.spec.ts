import { RegisterPaymentReferenceUseCase } from './register-payment-reference.use-case';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../domain/enums/app-enums';

function buildQueryRunnerMock() {
  const manager = {
    findOne: jest.fn(),
    save: jest.fn((...args: any[]) => Promise.resolve(args.length > 1 ? args[1] : args[0])),
  };
  return {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager,
  };
}

describe('RegisterPaymentReferenceUseCase', () => {
  let useCase: RegisterPaymentReferenceUseCase;
  let dataSource: any;
  let queryRunner: ReturnType<typeof buildQueryRunnerMock>;
  let transitions: { transition: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    queryRunner = buildQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };
    transitions = { transition: jest.fn().mockResolvedValue(true) };
    useCase = new RegisterPaymentReferenceUseCase(dataSource, transitions as any);
  });

  it('rejects an empty or whitespace-only reference without touching the database', async () => {
    await expect(useCase.execute('order-1', 'user-1', '   ')).rejects.toThrow(BadRequestException);
    await expect(useCase.execute('order-1', 'user-1', undefined as any)).rejects.toThrow(BadRequestException);
    expect(dataSource.createQueryRunner).not.toHaveBeenCalled();
  });

  it('rejects when the order does not exist', async () => {
    queryRunner.manager.findOne.mockResolvedValue(null);
    await expect(useCase.execute('order-1', 'user-1', 'TX-1')).rejects.toThrow(NotFoundException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('rejects when the order belongs to a different user (IDOR)', async () => {
    queryRunner.manager.findOne.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.PENDING_PAYMENT,
      user: { id: 'owner-user' },
    });
    await expect(useCase.execute('order-1', 'someone-else', 'TX-1')).rejects.toThrow(ForbiddenException);
    expect(queryRunner.manager.save).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('rejects with 409 when the order is no longer PENDING_PAYMENT (paid, verifying, expired...)', async () => {
    queryRunner.manager.findOne.mockResolvedValue({ id: 'order-1', status: OrderStatus.CANCELLED, user: { id: 'user-1' } });
    transitions.transition.mockResolvedValue(false);

    await expect(useCase.execute('order-1', 'user-1', 'TX-1')).rejects.toThrow('venció');
    await expect(useCase.execute('order-1', 'user-1', 'TX-1')).rejects.toThrow(ConflictException);
    expect(queryRunner.manager.save).not.toHaveBeenCalled();
  });

  it('registers a pending manual payment with the trimmed reference and moves the order to VERIFYING_PAYMENT (no stock change)', async () => {
    const order = { id: 'order-1', status: OrderStatus.PENDING_PAYMENT, user: { id: 'user-1' }, total_amount: 50 };
    queryRunner.manager.findOne.mockResolvedValue(order);

    const result = await useCase.execute('order-1', 'user-1', '  TX-12345  ');

    const [, payment] = queryRunner.manager.save.mock.calls[0];
    expect(payment).toMatchObject({
      method: PaymentMethod.BANK_TRANSFER,
      status: PaymentStatus.PENDING,
      amount: 50,
      external_reference: 'TX-12345',
    });
    // Solo desde PENDING_PAYMENT y sin apartar stock (transition, no confirmPayment).
    expect(transitions.transition).toHaveBeenCalledWith(
      queryRunner.manager,
      'order-1',
      [OrderStatus.PENDING_PAYMENT],
      OrderStatus.VERIFYING_PAYMENT,
    );
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result.reference).toBe('TX-12345');
  });
});
