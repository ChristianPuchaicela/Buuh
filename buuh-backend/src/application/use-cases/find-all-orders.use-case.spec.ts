import { FindAllOrdersUseCase } from './find-all-orders.use-case';

describe('FindAllOrdersUseCase', () => {
  let orderRepository: { findAll: jest.Mock; findAllPaginated: jest.Mock };
  let useCase: FindAllOrdersUseCase;

  beforeEach(() => {
    orderRepository = { findAll: jest.fn(), findAllPaginated: jest.fn() };
    useCase = new FindAllOrdersUseCase(orderRepository as any);
  });

  it('returns the full order list when no page/limit is given (default admin behavior)', async () => {
    const orders = [{ id: 'order-1' }, { id: 'order-2' }];
    orderRepository.findAll.mockResolvedValue(orders);

    const result = await useCase.execute();

    expect(orderRepository.findAll).toHaveBeenCalled();
    expect(orderRepository.findAllPaginated).not.toHaveBeenCalled();
    expect(result).toBe(orders);
  });

  it('returns a paginated envelope when both page and limit are given', async () => {
    const data = [{ id: 'order-1' }];
    orderRepository.findAllPaginated.mockResolvedValue({ data, total: 25 });

    const result = await useCase.execute(2, 10);

    expect(orderRepository.findAllPaginated).toHaveBeenCalledWith(2, 10);
    expect(orderRepository.findAll).not.toHaveBeenCalled();
    expect(result).toEqual({ data, total: 25, page: 2, limit: 10, totalPages: 3 });
  });
});
