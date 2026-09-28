import { RegisterPaymentReferenceUseCase } from './register-payment-reference.use-case';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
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

  beforeEach(() => {
    jest.clearAllMocks();
    queryRunner = buildQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };
    useCase = new RegisterPaymentReferenceUseCase(dataSource);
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

  it('rejects when the order is not awaiting payment', async () => {
    queryRunner.manager.findOne.mockResolvedValue({ id: 'order-1', status: OrderStatus.PAID, user: { id: 'user-1' } });
    await expect(useCase.execute('order-1', 'user-1', 'TX-1')).rejects.toThrow(BadRequestException);
  });

  it('registers a pending manual payment with the trimmed reference and moves the order to VERIFYING_PAYMENT', async () => {
    const order = { id: 'order-1', status: OrderStatus.WAITING_PROOF, user: { id: 'user-1' }, total_amount: 50 };
    queryRunner.manager.findOne.mockResolvedValue(order);

    const result = await useCase.execute('order-1', 'user-1', '  TX-12345  ');

    const [, payment] = queryRunner.manager.save.mock.calls[0];
    expect(payment).toMatchObject({
      method: PaymentMethod.BANK_TRANSFER,
      status: PaymentStatus.PENDING,
      amount: 50,
      external_reference: 'TX-12345',
    });
    expect(order.status).toBe(OrderStatus.VERIFYING_PAYMENT);
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result.reference).toBe('TX-12345');
  });
});
