import { ShipOrderUseCase } from './ship-order.use-case';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '../../domain/enums/app-enums';

describe('ShipOrderUseCase', () => {
  let useCase: ShipOrderUseCase;
  let dataSource: any;
  let orderRepo: { findOne: jest.Mock; save: jest.Mock };

  beforeEach(() => {
    orderRepo = { findOne: jest.fn(), save: jest.fn((order: any) => Promise.resolve(order)) };
    dataSource = { getRepository: jest.fn().mockReturnValue(orderRepo) };
    useCase = new ShipOrderUseCase(dataSource);
  });

  it('throws when the order does not exist', async () => {
    orderRepo.findOne.mockResolvedValue(null);

    await expect(useCase.execute('order-1', 'TRACK-1')).rejects.toThrow(NotFoundException);
  });

  it('rejects shipping an order that is not PAID yet', async () => {
    orderRepo.findOne.mockResolvedValue({ id: 'order-1', status: OrderStatus.WAITING_PROOF });

    await expect(useCase.execute('order-1', 'TRACK-1')).rejects.toThrow(BadRequestException);
    expect(orderRepo.save).not.toHaveBeenCalled();
  });

  it('marks a PAID order as SHIPPED with its tracking number', async () => {
    const order = { id: 'order-1', status: OrderStatus.PAID };
    orderRepo.findOne.mockResolvedValue(order);

    const result = await useCase.execute('order-1', 'TRACK-123');

    expect(order.status).toBe(OrderStatus.SHIPPED);
    expect((order as any).tracking_number).toBe('TRACK-123');
    expect(result).toBe(order);
  });
});
