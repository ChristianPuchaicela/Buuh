import { AdminOrdersUseCase, normalizeReference } from './admin-orders.use-case';
import { PaymentMethod, PaymentStatus } from '../../domain/enums/app-enums';

describe('AdminOrdersUseCase (spec 016: panel paginado)', () => {
  const repo = {
    findOpenForAdmin: jest.fn(),
    findHistoryPaginated: jest.fn(),
    findOrderIdsByReferences: jest.fn(),
    summary: jest.fn(),
  };
  const useCase = new AdminOrdersUseCase(repo as any);
  const manual = (ref: string, status = PaymentStatus.PENDING) => ({ method: PaymentMethod.BANK_TRANSFER, status, external_reference: ref });

  beforeEach(() => jest.clearAllMocks());

  it('normalizes references like the panel: no spaces or hyphens, uppercase', () => {
    expect(normalizeReference(' tx 55-5 ')).toBe('TX555');
    expect(normalizeReference(null)).toBe('');
  });

  it('marks duplicate references found in ANY order (also in the unloaded history)', async () => {
    const a = { id: 'A', payments: [manual('tx 555')] };
    const b = { id: 'B', payments: [manual('TX-777')] };
    const deuna = { id: 'D', payments: [{ method: PaymentMethod.DEUNA, status: PaymentStatus.PENDING, external_reference: 'fake_1' }] };
    repo.findOpenForAdmin.mockResolvedValue([a, b, deuna]);
    repo.findOrderIdsByReferences.mockResolvedValue([
      { reference: 'TX555', orderId: 'A' },
      { reference: 'TX555', orderId: 'OLD-1' }, // pedido del historial
      { reference: 'TX777', orderId: 'B' },
    ]);

    await useCase.open();

    expect(repo.findOrderIdsByReferences).toHaveBeenCalledWith(['TX555', 'TX777']); // sin Deuna
    expect((a.payments[0] as any).duplicate_reference_order_ids).toEqual(['OLD-1']);
    expect((b.payments[0] as any).duplicate_reference_order_ids).toEqual([]);
    expect((deuna.payments[0] as any).duplicate_reference_order_ids).toBeUndefined();
  });

  it('history is paginated with totals', async () => {
    repo.findHistoryPaginated.mockResolvedValue({ data: [{ id: 'X' }], total: 45 });
    await expect(useCase.history(2, 20)).resolves.toEqual({ data: [{ id: 'X' }], total: 45, page: 2, limit: 20, totalPages: 3 });
    expect(repo.findHistoryPaginated).toHaveBeenCalledWith(2, 20);
  });
});
