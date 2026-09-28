import { ShipOrderUseCase } from './ship-order.use-case';
import { OrderStatus } from '../../domain/enums/app-enums';

describe('ShipOrderUseCase', () => {
  it('ships through the same state machine path as PATCH /pedidos/:id/estado', async () => {
    const updateOrderStatus = { execute: jest.fn().mockResolvedValue({ new_status: OrderStatus.SHIPPED }) };
    const useCase = new ShipOrderUseCase(updateOrderStatus as any);

    await expect(useCase.execute('order-1', 'TRACK-123')).resolves.toEqual({ new_status: OrderStatus.SHIPPED });
    expect(updateOrderStatus.execute).toHaveBeenCalledWith('order-1', OrderStatus.SHIPPED, 'TRACK-123');
  });
});
