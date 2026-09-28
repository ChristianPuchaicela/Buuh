import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { CancellationReason, OrderStatus, PaymentStatus } from '../../domain/enums/app-enums';
import { OrderTransitionService } from '../services/order-transition.service';

/**
 * El admin cancela un pedido sin pagar (spec 014). El cliente no puede
 * cancelar. Los pedidos en verificación se resuelven aprobando o rechazando
 * el pago. No toca el stock: un pedido sin pagar no tiene nada apartado.
 */
@Injectable()
export class CancelOrderUseCase {
  constructor(
    private readonly dataSource: DataSource,
    private readonly transitions: OrderTransitionService,
  ) {}

  async execute(orderId: string, note?: string | null) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    const manager = queryRunner.manager;

    try {
      const order = await manager.findOne(Order, { where: { id: orderId } });
      if (!order) throw new NotFoundException('Orden no encontrada');

      const cancelled = await this.transitions.transition(manager, orderId, [OrderStatus.PENDING_PAYMENT], OrderStatus.CANCELLED, {
        cancellation: { reason: CancellationReason.ADMIN_CANCELLED, note: note?.trim() || null },
      });
      if (!cancelled) {
        throw new ConflictException(
          order.status === OrderStatus.VERIFYING_PAYMENT
            ? 'Este pedido está en verificación: aprueba o rechaza su pago'
            : 'Solo se pueden cancelar pedidos sin pagar',
        );
      }

      // Un cobro Deuna vigente deja de mostrarse. Si el cliente paga igual, el
      // webhook lo registra como PAID_ON_CANCELLED_ORDER y queda para reembolso.
      await manager
        .createQueryBuilder()
        .update(Payment)
        .set({ status: PaymentStatus.EXPIRED })
        .where('"orderId" = :orderId AND "status" = :pending', { orderId, pending: PaymentStatus.PENDING })
        .execute();

      await queryRunner.commitTransaction();
      return { id: orderId, status: OrderStatus.CANCELLED };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
