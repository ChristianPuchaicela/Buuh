import { AdminVerifyPaymentUseCase } from './admin-verify-payment.use-case';
import { NotFoundException } from '@nestjs/common';
import { OrderStatus } from '../../domain/enums/app-enums';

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

describe('AdminVerifyPaymentUseCase', () => {
  let useCase: AdminVerifyPaymentUseCase;
  let dataSource: any;
  let queryRunner: ReturnType<typeof buildQueryRunnerMock>;

  beforeEach(() => {
    queryRunner = buildQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };
    useCase = new AdminVerifyPaymentUseCase(dataSource);
  });

  it('throws when the payment does not exist', async () => {
    queryRunner.manager.findOne.mockResolvedValue(null);

    await expect(useCase.execute('payment-1', true)).rejects.toThrow(NotFoundException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('approves the payment, marks the order PAID and keeps the reserved stock untouched', async () => {
    const order = {
      id: 'order-1',
      status: OrderStatus.VERIFYING_PAYMENT,
      items: [{ product: { id: 'prod-1' }, quantity: 2 }],
    };
    const evidence = { id: 'evidence-1', user_note: null };
    const payment = { id: 'payment-1', order, evidence };
    queryRunner.manager.findOne.mockResolvedValueOnce(payment);

    const result = await useCase.execute('payment-1', true);

    expect(order.status).toBe(OrderStatus.PAID);
    expect(evidence.user_note).toBe('Aprobado por Admin');
    // No debe consultar productos para restaurar stock en la ruta de aprobación
    expect(queryRunner.manager.findOne).toHaveBeenCalledTimes(1);
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result.new_status).toBe(OrderStatus.PAID);
  });

  it('rejects the payment, reverts the order and restores stock for every item', async () => {
    const order = {
      id: 'order-1',
      status: OrderStatus.VERIFYING_PAYMENT,
      items: [
        { product: { id: 'prod-1' }, quantity: 2 },
        { product: { id: 'prod-2' }, quantity: 1 },
      ],
    };
    const evidence = { id: 'evidence-1', user_note: null };
    const payment = { id: 'payment-1', order, evidence };
    const productA = { id: 'prod-1', name: 'Camiseta', stock: 0 };
    const productB = { id: 'prod-2', name: 'Pantalón', stock: 3 };

    queryRunner.manager.findOne
      .mockResolvedValueOnce(payment)
      .mockResolvedValueOnce(productA)
      .mockResolvedValueOnce(productB);

    const result = await useCase.execute('payment-1', false, 'Comprobante ilegible');

    expect(order.status).toBe(OrderStatus.WAITING_PROOF);
    expect(productA.stock).toBe(2);
    expect(productB.stock).toBe(4);
    expect(evidence.user_note).toBe('Comprobante ilegible');
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result.new_status).toBe(OrderStatus.WAITING_PROOF);
  });

  it('rolls back the transaction if something fails mid-way', async () => {
    queryRunner.manager.findOne.mockRejectedValue(new Error('db down'));

    await expect(useCase.execute('payment-1', true)).rejects.toThrow('db down');
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });
});
