import { FindUserOrdersUseCase } from './find-user-orders.use-case';

describe('FindUserOrdersUseCase', () => {
  it("delegates to the repository, scoped to the given user's id", async () => {
    const orders = [{ id: 'order-1' }, { id: 'order-2' }];
    const orderRepository = { findByUserId: jest.fn().mockResolvedValue(orders) };
    const useCase = new FindUserOrdersUseCase(orderRepository as any);

    const result = await useCase.execute('user-1');

    expect(orderRepository.findByUserId).toHaveBeenCalledWith('user-1');
    expect(result).toBe(orders);
  });
});
