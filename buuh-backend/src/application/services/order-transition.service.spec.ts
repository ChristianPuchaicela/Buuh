import { OrderTransitionService } from './order-transition.service';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { Product } from '../../infrastructure/database/entities/product.entity';
import { CancellationReason, OrderStatus } from '../../domain/enums/app-enums';

/** Query builder encadenable de mentira: cada método devuelve el mismo objeto. */
function chain(results: { one?: unknown; many?: unknown[]; raw?: unknown[] } = {}) {
  const qb: any = {};
  for (const m of ['setLock', 'where', 'andWhere', 'orderBy', 'update', 'set', 'select', 'from', 'subQuery']) {
    qb[m] = jest.fn((...args: any[]) => {
      // andWhere recibe una función para el NOT EXISTS: se ejecuta para cubrirla.
      if (m === 'andWhere' && typeof args[0] === 'function') args[0](qb);
      return qb;
    });
  }
  qb.getQuery = jest.fn(() => '(SELECT 1)');
  qb.getOne = jest.fn().mockResolvedValue(results.one ?? null);
  qb.getMany = jest.fn().mockResolvedValue(results.many ?? []);
  qb.getRawMany = jest.fn().mockResolvedValue(results.raw ?? []);
  qb.execute = jest.fn().mockResolvedValue({ affected: 1 });
  return qb;
}

describe('OrderTransitionService', () => {
  const service = new OrderTransitionService();
  let manager: any;
  let orderQb: any;
  let productQb: any;
  let updateQbs: any[];

  const setup = (order: unknown, products: unknown[], items: unknown[]) => {
    orderQb = chain({ one: order });
    productQb = chain({ many: products });
    updateQbs = [];
    manager.createQueryBuilder.mockImplementation((entity?: unknown) => {
      if (entity === Order) return orderQb;
      if (entity === Product) return productQb;
      const qb = chain();
      updateQbs.push(qb);
      return qb;
    });
    manager.find.mockResolvedValue(items);
  };

  beforeEach(() => {
    manager = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      find: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
  });

  describe('transition', () => {
    it('applies a conditional update and reports whether it won', async () => {
      await expect(
        service.transition(manager, 'o1', [OrderStatus.PENDING_PAYMENT], OrderStatus.VERIFYING_PAYMENT),
      ).resolves.toBe(true);
      const [entity, criteria, changes] = manager.update.mock.calls[0];
      expect(entity).toBe(Order);
      expect(criteria.id).toBe('o1');
      expect(criteria.status.value).toEqual([OrderStatus.PENDING_PAYMENT]); // In([...])
      expect(changes).toEqual({ status: OrderStatus.VERIFYING_PAYMENT });

      manager.update.mockResolvedValue({ affected: 0 });
      await expect(
        service.transition(manager, 'o1', [OrderStatus.PENDING_PAYMENT], OrderStatus.VERIFYING_PAYMENT),
      ).resolves.toBe(false);
    });

    it('records reason, note and date when cancelling', async () => {
      await service.transition(manager, 'o1', [OrderStatus.VERIFYING_PAYMENT], OrderStatus.CANCELLED, {
        cancellation: { reason: CancellationReason.PAYMENT_REJECTED, note: 'Comprobante falso' },
      });
      const changes = manager.update.mock.calls[0][2];
      expect(changes).toMatchObject({
        status: OrderStatus.CANCELLED,
        cancellation_reason: CancellationReason.PAYMENT_REJECTED,
        cancellation_note: 'Comprobante falso',
      });
      expect(changes.cancelled_at).toBeInstanceOf(Date);
    });

    it('refuses transitions the state machine does not allow (programming error, nothing is written)', async () => {
      await expect(service.transition(manager, 'o1', [OrderStatus.PAID], OrderStatus.CANCELLED, {
        cancellation: { reason: CancellationReason.ADMIN_CANCELLED },
      })).rejects.toThrow('no permitida');
      await expect(service.transition(manager, 'o1', [OrderStatus.CANCELLED], OrderStatus.PENDING_PAYMENT)).rejects.toThrow('no permitida');
      await expect(service.transition(manager, 'o1', [OrderStatus.VERIFYING_PAYMENT], OrderStatus.PAID)).rejects.toThrow('confirmPayment');
      await expect(service.transition(manager, 'o1', [OrderStatus.PENDING_PAYMENT], OrderStatus.CANCELLED)).rejects.toThrow('motivo');
      expect(manager.update).not.toHaveBeenCalled();
    });
  });

  describe('confirmPayment', () => {
    const verifying = { id: 'o1', status: OrderStatus.VERIFYING_PAYMENT, stock_reserved: false };

    it('reserves stock of every product (summing repeated lines, sorted by id) and marks the order PAID', async () => {
      setup(
        verifying,
        [{ id: 'a', stock: 3 }, { id: 'b', stock: 1 }],
        [
          { product: { id: 'b' }, quantity: 1 },
          { product: { id: 'a' }, quantity: 1 },
          { product: { id: 'a' }, quantity: 2 },
        ],
      );

      await expect(service.confirmPayment(manager, 'o1', [OrderStatus.VERIFYING_PAYMENT])).resolves.toBe('PAID');

      expect(orderQb.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(productQb.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(productQb.where).toHaveBeenCalledWith('p.id IN (:...productIds)', { productIds: ['a', 'b'] });
      expect(updateQbs.map((qb) => qb.where.mock.calls[0][1].id)).toEqual(['a', 'b']);
      expect(updateQbs.map((qb) => qb.set.mock.calls[0][0].stock())).toEqual(['"stock" - 3', '"stock" - 1']);
      expect(manager.update).toHaveBeenCalledWith(Order, { id: 'o1' }, { status: OrderStatus.PAID, stock_reserved: true });
    });

    it('if any product falls short, reserves nothing and cancels the order as OUT_OF_STOCK', async () => {
      setup(verifying, [{ id: 'a', stock: 5 }, { id: 'b', stock: 0 }], [
        { product: { id: 'a' }, quantity: 1 },
        { product: { id: 'b' }, quantity: 1 },
      ]);

      await expect(service.confirmPayment(manager, 'o1', [OrderStatus.VERIFYING_PAYMENT])).resolves.toBe('OUT_OF_STOCK');

      expect(updateQbs).toHaveLength(0); // ningún producto descontado
      const [, criteria, changes] = manager.update.mock.calls[0];
      expect(criteria).toEqual({ id: 'o1' });
      expect(changes).toMatchObject({ status: OrderStatus.CANCELLED, cancellation_reason: CancellationReason.OUT_OF_STOCK });
    });

    it('a deleted product counts as out of stock', async () => {
      setup(verifying, [], [{ product: { id: 'gone' }, quantity: 1 }]);
      await expect(service.confirmPayment(manager, 'o1', [OrderStatus.VERIFYING_PAYMENT])).resolves.toBe('OUT_OF_STOCK');
    });

    it.each([
      ['missing', null],
      ['in another status', { ...verifying, status: OrderStatus.CANCELLED }],
      ['already reserved', { ...verifying, stock_reserved: true }],
    ])('returns STATE_CHANGED without touching anything when the order is %s', async (_label, order) => {
      setup(order, [], []);
      await expect(service.confirmPayment(manager, 'o1', [OrderStatus.VERIFYING_PAYMENT])).resolves.toBe('STATE_CHANGED');
      expect(manager.update).not.toHaveBeenCalled();
      expect(manager.find).not.toHaveBeenCalled();
    });

    it('refuses to confirm from a status that cannot be paid', async () => {
      await expect(service.confirmPayment(manager, 'o1', [OrderStatus.SHIPPED])).rejects.toThrow('no permitida');
    });
  });

  describe('expireUnpaid', () => {
    it('cancels as EXPIRED_UNPAID the unpaid orders older than 24 h without a live Deuna charge', async () => {
      const qb = chain({ raw: [{ id: 'o1' }, { id: 'o2' }] });
      manager.createQueryBuilder.mockReturnValue(qb);
      manager.update.mockResolvedValueOnce({ affected: 1 }).mockResolvedValueOnce({ affected: 0 }); // o2 cambió mientras tanto
      const now = new Date('2026-09-28T12:00:00Z');

      await expect(service.expireUnpaid(manager, now)).resolves.toEqual(['o1']);

      expect(qb.andWhere).toHaveBeenCalledWith('o.created_at < :cutoff', { cutoff: new Date('2026-09-27T12:00:00Z') });
      expect(qb.andWhere).toHaveBeenCalledWith('p.expires_at > :now', { now });
      const [, criteria, changes] = manager.update.mock.calls[0];
      expect(criteria.status.value).toEqual([OrderStatus.PENDING_PAYMENT]);
      expect(changes).toMatchObject({ status: OrderStatus.CANCELLED, cancellation_reason: CancellationReason.EXPIRED_UNPAID });
    });
  });
});
