import { Injectable, Logger } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { OrderItem } from '../../infrastructure/database/entities/order-item.entity';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { Product } from '../../infrastructure/database/entities/product.entity';
import { CancellationReason, OrderStatus, PaymentStatus } from '../../domain/enums/app-enums';
import { transitionEffect, UNPAID_ORDER_TTL_HOURS } from '../../domain/order-state-machine';

export interface CancellationInfo {
  reason: CancellationReason;
  note?: string | null;
}

/** Resultado de confirmar el pago de un pedido. */
export type ConfirmPaymentResult =
  | 'PAID' // stock apartado y pedido pagado
  | 'OUT_OF_STOCK' // no alcanzó el stock: pedido cancelado, sin tocar el stock
  | 'STATE_CHANGED'; // el pedido ya no estaba en un estado desde el que se pueda pagar

/**
 * Aplica la máquina de estados del pedido (spec 014). Todos los métodos
 * trabajan dentro de la transacción del llamador (`manager`), así el cambio de
 * estado, el stock y el pago se guardan juntos o no se guarda nada.
 *
 * Los cambios son condicionales (WHERE status IN ...): si otro proceso cambió
 * el pedido antes, no se toca nada y el llamador decide (409, evento, etc.).
 */
@Injectable()
export class OrderTransitionService {
  private readonly logger = new Logger(OrderTransitionService.name);

  /**
   * Transición sin efecto en el stock. Devuelve false si el pedido no estaba
   * en ninguno de los estados `from`.
   */
  async transition(
    manager: EntityManager,
    orderId: string,
    from: readonly OrderStatus[],
    to: OrderStatus,
    options: { cancellation?: CancellationInfo; tracking_number?: string } = {},
  ): Promise<boolean> {
    for (const status of from) {
      const effect = transitionEffect(status, to);
      // Errores de programación, no del usuario: el llamador pidió algo que la
      // máquina no permite o que requiere apartar stock (usar confirmPayment).
      if (effect === null) throw new Error(`Transición no permitida: ${status} → ${to}`);
      if (effect !== 'NONE') throw new Error(`${status} → ${to} aparta stock: usar confirmPayment()`);
    }
    if (to === OrderStatus.CANCELLED && !options.cancellation) {
      throw new Error('Cancelar un pedido requiere un motivo');
    }

    const changes: Partial<Order> = { status: to };
    if (options.tracking_number !== undefined) changes.tracking_number = options.tracking_number;
    if (options.cancellation) {
      changes.cancellation_reason = options.cancellation.reason;
      changes.cancellation_note = options.cancellation.note ?? null;
      changes.cancelled_at = new Date();
    }

    const result = await manager.update(Order, { id: orderId, status: In([...from]) }, changes);
    return (result.affected ?? 0) > 0;
  }

  /**
   * Confirma el pago: aparta el stock de todas las prendas y pasa el pedido a
   * PAID. Si alguna prenda no alcanza, no aparta ninguna y cancela el pedido
   * como OUT_OF_STOCK (el llamador marca el pago para reembolso).
   *
   * Bloquea primero la fila del pedido y después las de los productos,
   * ordenadas por id: dos confirmaciones simultáneas de la misma pieza se
   * ejecutan una tras otra y la segunda ve el stock ya descontado.
   */
  async confirmPayment(
    manager: EntityManager,
    orderId: string,
    from: readonly OrderStatus[],
  ): Promise<ConfirmPaymentResult> {
    for (const status of from) {
      if (transitionEffect(status, OrderStatus.PAID) !== 'RESERVE') {
        throw new Error(`Transición no permitida: ${status} → PAID`);
      }
    }

    const order = await manager
      .createQueryBuilder(Order, 'o')
      .setLock('pessimistic_write')
      .where('o.id = :orderId', { orderId })
      .getOne();
    if (!order || !from.includes(order.status) || order.stock_reserved) return 'STATE_CHANGED';

    const items = await manager.find(OrderItem, {
      where: { order: { id: orderId } },
      relations: ['product'],
    });
    const needed = new Map<string, number>();
    for (const item of items) {
      needed.set(item.product.id, (needed.get(item.product.id) ?? 0) + item.quantity);
    }
    const productIds = [...needed.keys()].sort();

    const products = productIds.length
      ? await manager
          .createQueryBuilder(Product, 'p')
          .setLock('pessimistic_write')
          .where('p.id IN (:...productIds)', { productIds })
          .orderBy('p.id')
          .getMany()
      : [];
    const stockById = new Map(products.map((p) => [p.id, p.stock]));
    const missing = productIds.filter((id) => (stockById.get(id) ?? 0) < needed.get(id)!);

    if (missing.length > 0) {
      await manager.update(
        Order,
        { id: orderId },
        { status: OrderStatus.CANCELLED, cancellation_reason: CancellationReason.OUT_OF_STOCK, cancelled_at: new Date() },
      );
      this.logger.warn(`Pedido ${orderId}: pago confirmado sin stock de ${missing.join(', ')} → OUT_OF_STOCK`);
      return 'OUT_OF_STOCK';
    }

    for (const id of productIds) {
      await manager
        .createQueryBuilder()
        .update(Product)
        .set({ stock: () => `"stock" - ${Number(needed.get(id))}` })
        .where('id = :id', { id })
        .execute();
    }
    await manager.update(Order, { id: orderId }, { status: OrderStatus.PAID, stock_reserved: true });
    return 'PAID';
  }

  /**
   * Vence los pedidos sin pagar con más de UNPAID_ORDER_TTL_HOURS, salvo los que
   * tienen un cobro Deuna vigente. Devuelve los ids vencidos.
   */
  async expireUnpaid(manager: EntityManager, now = new Date()): Promise<string[]> {
    const cutoff = new Date(now.getTime() - UNPAID_ORDER_TTL_HOURS * 3600_000);
    const candidates = await manager
      .createQueryBuilder(Order, 'o')
      .select('o.id', 'id')
      .where('o.status = :pending', { pending: OrderStatus.PENDING_PAYMENT })
      .andWhere('o.created_at < :cutoff', { cutoff })
      .andWhere((qb) => {
        const sub = qb
          .subQuery()
          .select('1')
          .from(Payment, 'p')
          .where('p."orderId" = o.id')
          .andWhere('p.status = :paymentPending', { paymentPending: PaymentStatus.PENDING })
          .andWhere('p.expires_at > :now', { now })
          .getQuery();
        return `NOT EXISTS ${sub}`;
      })
      .getRawMany<{ id: string }>();

    const expired: string[] = [];
    for (const { id } of candidates) {
      const done = await this.transition(manager, id, [OrderStatus.PENDING_PAYMENT], OrderStatus.CANCELLED, {
        cancellation: { reason: CancellationReason.EXPIRED_UNPAID },
      });
      if (done) expired.push(id);
    }
    return expired;
  }
}
