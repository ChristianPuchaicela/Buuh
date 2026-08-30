import { UpdateOrderStatusUseCase } from './update-order-status.use-case';
import { BadRequestException, NotFoundException } from '@nestjs/common';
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

describe('UpdateOrderStatusUseCase', () => {
  let useCase: UpdateOrderStatusUseCase;
  let dataSource: any;
  let queryRunner: ReturnType<typeof buildQueryRunnerMock>;

  beforeEach(() => {
    jest.clearAllMocks();
    queryRunner = buildQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };
    useCase = new UpdateOrderStatusUseCase(dataSource);
  });

  it('throws when the order does not exist', async () => {
    queryRunner.manager.findOne.mockResolvedValueOnce(null);

    await expect(useCase.execute('order-1', OrderStatus.CANCELLED)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects a status transition that is not in the allowed state machine', async () => {
    queryRunner.manager.findOne.mockResolvedValueOnce({
      id: 'order-1',
      status: OrderStatus.PAID,
      items: [],
    });

    // PAID solo puede pasar a SHIPPED, nunca directo a CANCELLED
    await expect(useCase.execute('order-1', OrderStatus.CANCELLED)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('restores stock for every item when an order is cancelled', async () => {
    const order = {
      id: 'order-1',
      status: OrderStatus.WAITING_PROOF,
      items: [
        { product: { id: 'prod-1' }, quantity: 3 },
        { product: { id: 'prod-2' }, quantity: 1 },
      ],
    };
    const productA = { id: 'prod-1', name: 'Camiseta', stock: 2 };
    const productB = { id: 'prod-2', name: 'Pantalón', stock: 0 };

    queryRunner.manager.findOne
      .mockResolvedValueOnce(order)
      .mockResolvedValueOnce(productA)
      .mockResolvedValueOnce(productB);

    const result = await useCase.execute('order-1', OrderStatus.CANCELLED);

    expect(productA.stock).toBe(5);
    expect(productB.stock).toBe(1);
    expect(order.status).toBe(OrderStatus.CANCELLED);
    expect(result.message).toContain('Stock restaurado');
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
  });

  it('sets the tracking number on a valid transition without touching stock', async () => {
    const order = { id: 'order-1', status: OrderStatus.PAID, items: [] };
    queryRunner.manager.findOne.mockResolvedValueOnce(order);

    const result = await useCase.execute('order-1', OrderStatus.SHIPPED, 'TRACK-123');

    expect(order.status).toBe(OrderStatus.SHIPPED);
    expect((order as any).tracking_number).toBe('TRACK-123');
    expect(result.new_status).toBe(OrderStatus.SHIPPED);
    expect(result.previous_status).toBe(OrderStatus.PAID);
  });
});
