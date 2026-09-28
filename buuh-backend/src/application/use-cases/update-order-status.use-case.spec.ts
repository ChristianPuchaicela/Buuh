import { UpdateOrderStatusUseCase } from './update-order-status.use-case';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '../../domain/enums/app-enums';

function buildQueryRunnerMock() {
  const manager = { findOne: jest.fn() };
  return {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager,
  };
}

describe('UpdateOrderStatusUseCase', () => {
  let useCase: UpdateOrderStatusUseCase;
  let dataSource: any;
  let queryRunner: ReturnType<typeof buildQueryRunnerMock>;
  let transitions: { transition: jest.Mock };

  beforeEach(() => {
    queryRunner = buildQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };
    transitions = { transition: jest.fn().mockResolvedValue(true) };
    useCase = new UpdateOrderStatusUseCase(dataSource, transitions as any);
  });

  it.each([OrderStatus.PAID, OrderStatus.CANCELLED, OrderStatus.PENDING_PAYMENT, OrderStatus.VERIFYING_PAYMENT, OrderStatus.WAITING_PROOF])(
    'refuses %s: paying, rejecting and cancelling have their own endpoints (400)',
    async (status) => {
      await expect(useCase.execute('order-1', status)).rejects.toThrow(BadRequestException);
      expect(dataSource.createQueryRunner).not.toHaveBeenCalled();
    },
  );

  it('requires a tracking number to ship', async () => {
    await expect(useCase.execute('order-1', OrderStatus.SHIPPED, '  ')).rejects.toThrow(BadRequestException);
  });

  it('throws when the order does not exist', async () => {
    queryRunner.manager.findOne.mockResolvedValue(null);

    await expect(useCase.execute('order-1', OrderStatus.SHIPPED, 'TRACK-1')).rejects.toThrow(NotFoundException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('ships a PAID order with its tracking number through the state machine', async () => {
    queryRunner.manager.findOne.mockResolvedValue({ id: 'order-1', status: OrderStatus.PAID });

    const result = await useCase.execute('order-1', OrderStatus.SHIPPED, ' TRACK-123 ');

    expect(transitions.transition).toHaveBeenCalledWith(queryRunner.manager, 'order-1', [OrderStatus.PAID], OrderStatus.SHIPPED, {
      tracking_number: 'TRACK-123',
    });
    expect(result).toMatchObject({ previous_status: OrderStatus.PAID, new_status: OrderStatus.SHIPPED, tracking_number: 'TRACK-123' });
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
  });

  it('completes a SHIPPED order', async () => {
    queryRunner.manager.findOne.mockResolvedValue({ id: 'order-1', status: OrderStatus.SHIPPED });

    await useCase.execute('order-1', OrderStatus.COMPLETED);

    expect(transitions.transition).toHaveBeenCalledWith(queryRunner.manager, 'order-1', [OrderStatus.SHIPPED], OrderStatus.COMPLETED, {});
  });

  it('shipping an order that is not PAID → 409 (e.g. still verifying its payment)', async () => {
    queryRunner.manager.findOne.mockResolvedValue({ id: 'order-1', status: OrderStatus.VERIFYING_PAYMENT });
    transitions.transition.mockResolvedValue(false);

    await expect(useCase.execute('order-1', OrderStatus.SHIPPED, 'TRACK-1')).rejects.toThrow(ConflictException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });
});
