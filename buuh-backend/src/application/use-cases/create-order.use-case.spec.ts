import { CreateOrderUseCase } from './create-order.use-case';
import { BadRequestException, NotFoundException } from '@nestjs/common';

function buildQueryRunnerMock() {
  const manager = {
    findOne: jest.fn(),
    save: jest.fn((...args: any[]) => Promise.resolve(args.length > 1 ? args[1] : args[0])),
    insert: jest.fn(),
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

describe('CreateOrderUseCase', () => {
  let useCase: CreateOrderUseCase;
  let orderRepository: any;
  let dataSource: any;
  let shippingService: { getShippingCost: jest.Mock };
  let queryRunner: ReturnType<typeof buildQueryRunnerMock>;

  const dto = {
    items: [{ productId: 'prod-1', quantity: 2 }],
    shipping_address: { province: 'Pichincha', city: 'Quito' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    queryRunner = buildQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };
    orderRepository = {};
    shippingService = { getShippingCost: jest.fn().mockResolvedValue(5) };
    useCase = new CreateOrderUseCase(orderRepository, dataSource, shippingService as any);
  });

  it('rejects when there is no shipping coverage for the address', async () => {
    shippingService.getShippingCost.mockResolvedValue(null);

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow(BadRequestException);
    expect(dataSource.createQueryRunner).not.toHaveBeenCalled();
  });

  it('rejects when a product in the cart no longer exists', async () => {
    queryRunner.manager.findOne.mockResolvedValue(null);

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow(NotFoundException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('rejects when requested quantity exceeds available stock', async () => {
    queryRunner.manager.findOne.mockResolvedValue({ id: 'prod-1', name: 'Camiseta', price: 20, stock: 1 });

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow(BadRequestException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('rejects an out-of-stock product before touching quantities', async () => {
    queryRunner.manager.findOne.mockResolvedValue({ id: 'prod-1', name: 'Camiseta', price: 20, stock: 0 });

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow('está agotado');
  });

  it('recomputes the price from the database instead of trusting the client, and reserves stock', async () => {
    const product = { id: 'prod-1', name: 'Camiseta', price: 99.99, stock: 10 };
    queryRunner.manager.findOne
      .mockResolvedValueOnce(product) // producto dentro del loop de items
      .mockResolvedValueOnce({ id: 'order-1', total_amount: 204.98 }); // orden ya persistida

    queryRunner.manager.insert.mockResolvedValue({ identifiers: [{ id: 'order-1' }] });

    const result = await useCase.execute('user-1', dto as any);

    // 2 unidades * 99.99 (precio de la BD, no del DTO) + 5 de envío = 204.98
    const [, orderData] = queryRunner.manager.insert.mock.calls[0];
    expect(orderData.subtotal).toBeCloseTo(199.98);
    expect(orderData.total_amount).toBeCloseTo(204.98);
    expect(product.stock).toBe(8); // se descontó el stock reservado
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result.id).toBe('order-1');
  });

  it('rolls back the whole transaction if persisting the order fails', async () => {
    const product = { id: 'prod-1', name: 'Camiseta', price: 10, stock: 10 };
    queryRunner.manager.findOne.mockResolvedValueOnce(product);
    queryRunner.manager.insert.mockRejectedValue(new Error('db down'));

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow('db down');
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });
});
