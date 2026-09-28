import { AdminVerifyPaymentUseCase } from './admin-verify-payment.use-case';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CancellationReason, OrderStatus, PaymentStatus } from '../../domain/enums/app-enums';

function buildQueryRunnerMock() {
  const manager = {
    findOne: jest.fn(),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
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
  let transitions: { confirmPayment: jest.Mock; transition: jest.Mock };

  const payment = { id: 'payment-1', status: PaymentStatus.PENDING, order: { id: 'order-1', status: OrderStatus.VERIFYING_PAYMENT } };
  const paymentUpdates = () => queryRunner.manager.update.mock.calls.map(([, , changes]) => changes);

  beforeEach(() => {
    queryRunner = buildQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };
    transitions = {
      confirmPayment: jest.fn().mockResolvedValue('PAID'),
      transition: jest.fn().mockResolvedValue(true),
    };
    useCase = new AdminVerifyPaymentUseCase(dataSource, transitions as any);
    queryRunner.manager.findOne.mockResolvedValue(payment);
  });

  it('throws when the payment does not exist', async () => {
    queryRunner.manager.findOne.mockResolvedValue(null);

    await expect(useCase.execute('payment-1', true)).rejects.toThrow(NotFoundException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('approves: payment APPROVED with paid_at and the order is confirmed (stock reserved) from VERIFYING_PAYMENT only', async () => {
    const result = await useCase.execute('payment-1', true, '  Llegó a Pichincha  ');

    const [, criteria, changes] = queryRunner.manager.update.mock.calls[0];
    expect(criteria).toEqual({ id: 'payment-1', status: PaymentStatus.PENDING });
    expect(changes).toMatchObject({ status: PaymentStatus.APPROVED, admin_note: 'Llegó a Pichincha' });
    expect(changes.paid_at).toBeInstanceOf(Date);
    expect(transitions.confirmPayment).toHaveBeenCalledWith(queryRunner.manager, 'order-1', [OrderStatus.VERIFYING_PAYMENT]);
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result).toMatchObject({ outcome: 'PAID', new_status: OrderStatus.PAID });
  });

  it('approves without stock: order cancelled by confirmPayment and the payment is left for refund', async () => {
    transitions.confirmPayment.mockResolvedValue('OUT_OF_STOCK');

    const result = await useCase.execute('payment-1', true);

    expect(paymentUpdates()).toContainEqual({ status: PaymentStatus.REFUND_PENDING });
    expect(result).toMatchObject({ outcome: 'OUT_OF_STOCK', new_status: OrderStatus.CANCELLED });
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
  });

  it('rejects without a reason → 400 before touching the database', async () => {
    await expect(useCase.execute('payment-1', false)).rejects.toThrow(BadRequestException);
    await expect(useCase.execute('payment-1', false, '   ')).rejects.toThrow(BadRequestException);
    expect(dataSource.createQueryRunner).not.toHaveBeenCalled();
  });

  it('rejects with a reason: payment FAILED, order CANCELLED (PAYMENT_REJECTED) with the note, stock untouched', async () => {
    const result = await useCase.execute('payment-1', false, 'No recibimos la transferencia');

    expect(paymentUpdates()[0]).toEqual({ status: PaymentStatus.FAILED, admin_note: 'No recibimos la transferencia' });
    expect(transitions.transition).toHaveBeenCalledWith(
      queryRunner.manager,
      'order-1',
      [OrderStatus.VERIFYING_PAYMENT],
      OrderStatus.CANCELLED,
      { cancellation: { reason: CancellationReason.PAYMENT_REJECTED, note: 'No recibimos la transferencia' } },
    );
    expect(transitions.confirmPayment).not.toHaveBeenCalled();
    expect(result).toMatchObject({ outcome: 'REJECTED', new_status: OrderStatus.CANCELLED });
  });

  it('a payment already reviewed (double click, two admins) → 409 and nothing else changes', async () => {
    queryRunner.manager.update.mockResolvedValueOnce({ affected: 0 });

    await expect(useCase.execute('payment-1', false, 'Falso')).rejects.toThrow(ConflictException);
    expect(transitions.transition).not.toHaveBeenCalled();
    expect(transitions.confirmPayment).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('the order left VERIFYING_PAYMENT meanwhile → 409 and rollback (payment claim undone)', async () => {
    transitions.confirmPayment.mockResolvedValue('STATE_CHANGED');
    await expect(useCase.execute('payment-1', true)).rejects.toThrow(ConflictException);

    transitions.transition.mockResolvedValue(false);
    await expect(useCase.execute('payment-1', false, 'Falso')).rejects.toThrow(ConflictException);

    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(2);
  });

  it('rolls back the transaction if something fails mid-way', async () => {
    queryRunner.manager.findOne.mockRejectedValue(new Error('db down'));

    await expect(useCase.execute('payment-1', true)).rejects.toThrow('db down');
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });
});
