import { CreateOrderUseCase } from './create-order.use-case';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '../../domain/enums/app-enums';

function buildQueryRunnerMock() {
  const manager = {
    query: jest.fn().mockResolvedValue([]),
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

  /** Sin pedido abierto; después, los productos en orden. */
  const noOpenOrderThen = (...products: unknown[]) => {
    queryRunner.manager.findOne.mockResolvedValueOnce(null);
    for (const product of products) queryRunner.manager.findOne.mockResolvedValueOnce(product);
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

  it('locks the customer row so two simultaneous checkouts are serialized', async () => {
    noOpenOrderThen(null);
    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow(NotFoundException);

    expect(queryRunner.manager.query).toHaveBeenCalledWith(expect.stringContaining('FOR UPDATE'), ['user-1']);
  });

  it('rejects with 409 OPEN_ORDER_EXISTS when the customer already has an open order', async () => {
    queryRunner.manager.findOne.mockResolvedValueOnce({ id: 'order-open', status: OrderStatus.VERIFYING_PAYMENT });

    const error = await useCase.execute('user-1', dto as any).catch((e) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect(error.getResponse()).toMatchObject({ code: 'OPEN_ORDER_EXISTS', orderId: 'order-open' });
    expect(queryRunner.manager.insert).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('rejects when a product in the cart no longer exists', async () => {
    noOpenOrderThen(null);

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow(NotFoundException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('only looks up ACTIVE products: a deactivated one is "not found" (spec 016)', async () => {
    noOpenOrderThen(null);
    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow(NotFoundException);
    const productLookup = queryRunner.manager.findOne.mock.calls[1][1];
    expect(productLookup.where).toEqual({ id: 'prod-1', is_active: true });
  });

  it('rejects when requested quantity exceeds available stock', async () => {
    noOpenOrderThen({ id: 'prod-1', name: 'Camiseta', price: 20, stock: 1 });

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow(BadRequestException);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('adds up repeated lines of the same product against its stock', async () => {
    const product = { id: 'prod-1', name: 'Camiseta', price: 20, stock: 1 };
    noOpenOrderThen(product, product);
    const repeated = { ...dto, items: [{ productId: 'prod-1', quantity: 1 }, { productId: 'prod-1', quantity: 1 }] };

    await expect(useCase.execute('user-1', repeated as any)).rejects.toThrow('Solicitado: 2');
  });

  it('rejects an out-of-stock product before touching quantities', async () => {
    noOpenOrderThen({ id: 'prod-1', name: 'Camiseta', price: 20, stock: 0 });

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow('está agotado');
  });

  it('recomputes the price from the database and does NOT reserve stock (spec 014)', async () => {
    const product = { id: 'prod-1', name: 'Camiseta', price: 99.99, stock: 10 };
    noOpenOrderThen(product, { id: 'order-1', total_amount: 204.98 });
    queryRunner.manager.insert.mockResolvedValue({ identifiers: [{ id: 'order-1' }] });

    const result = await useCase.execute('user-1', dto as any);

    // 2 unidades * 99.99 (precio de la BD, no del DTO) + 5 de envío = 204.98
    const [, orderData] = queryRunner.manager.insert.mock.calls[0];
    expect(orderData.subtotal).toBeCloseTo(199.98);
    expect(orderData.total_amount).toBeCloseTo(204.98);
    expect(orderData.status).toBe(OrderStatus.PENDING_PAYMENT);
    expect(product.stock).toBe(10); // la prenda se aparta al confirmar el pago
    expect(queryRunner.manager.save).not.toHaveBeenCalled();
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result.id).toBe('order-1');
  });

  it('rolls back the whole transaction if persisting the order fails', async () => {
    noOpenOrderThen({ id: 'prod-1', name: 'Camiseta', price: 10, stock: 10 });
    queryRunner.manager.insert.mockRejectedValue(new Error('db down'));

    await expect(useCase.execute('user-1', dto as any)).rejects.toThrow('db down');
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });
});
