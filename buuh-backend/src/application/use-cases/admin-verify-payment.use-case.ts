import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { CancellationReason, OrderStatus, PaymentStatus } from '../../domain/enums/app-enums';
import { OrderTransitionService } from '../services/order-transition.service';

export type VerifyPaymentOutcome = 'PAID' | 'OUT_OF_STOCK' | 'REJECTED';

/**
 * El admin revisa un pago manual (QR estático o transferencia) de un pedido en
 * VERIFYING_PAYMENT (spec 014):
 * - aprobar: se aparta la prenda y el pedido pasa a PAID; si ya no hay stock,
 *   el pedido se cancela (OUT_OF_STOCK) y el pago queda para reembolso;
 * - rechazar (motivo obligatorio, lo ve el cliente): el pedido se cancela.
 *   No toca el stock, porque nunca se apartó.
 */
@Injectable()
export class AdminVerifyPaymentUseCase {
  private readonly logger = new Logger(AdminVerifyPaymentUseCase.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly transitions: OrderTransitionService,
  ) {}

  async execute(paymentId: string, isApproved: boolean, adminNote?: string | null) {
    const note = adminNote?.trim() || null;
    if (!isApproved && !note) {
      throw new BadRequestException('Escribe el motivo del rechazo; el cliente lo verá');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    const manager = queryRunner.manager;

    try {
      const payment = await manager.findOne(Payment, { where: { id: paymentId }, relations: ['order'] });
      if (!payment) throw new NotFoundException('Pago no encontrado');

      // Reclama el pago: solo uno de dos clics (o dos admins) llega a revisarlo.
      const newPaymentStatus = isApproved ? PaymentStatus.APPROVED : PaymentStatus.FAILED;
      const claimed = await manager.update(
        Payment,
        { id: paymentId, status: PaymentStatus.PENDING },
        { status: newPaymentStatus, admin_note: note, ...(isApproved ? { paid_at: new Date() } : {}) },
      );
      if (!claimed.affected) throw new ConflictException('Este pago ya fue revisado');

      const orderId = payment.order.id;
      let outcome: VerifyPaymentOutcome;

      if (isApproved) {
        const result = await this.transitions.confirmPayment(manager, orderId, [OrderStatus.VERIFYING_PAYMENT]);
        if (result === 'STATE_CHANGED') throw new ConflictException('El pedido ya no está en verificación');
        if (result === 'OUT_OF_STOCK') {
          // El dinero llegó pero la prenda ya se vendió: hay que devolverlo.
          await manager.update(Payment, { id: paymentId }, { status: PaymentStatus.REFUND_PENDING });
        }
        outcome = result;
      } else {
        const cancelled = await this.transitions.transition(
          manager,
          orderId,
          [OrderStatus.VERIFYING_PAYMENT],
          OrderStatus.CANCELLED,
          { cancellation: { reason: CancellationReason.PAYMENT_REJECTED, note } },
        );
        if (!cancelled) throw new ConflictException('El pedido ya no está en verificación');
        outcome = 'REJECTED';
      }

      await queryRunner.commitTransaction();
      this.logger.log(`Pago ${paymentId} del pedido ${orderId}: ${outcome}`);

      return {
        outcome,
        new_status: outcome === 'PAID' ? OrderStatus.PAID : OrderStatus.CANCELLED,
        message: {
          PAID: 'Pago aprobado: la prenda quedó apartada',
          OUT_OF_STOCK: 'La prenda ya no estaba disponible: pedido cancelado y reembolso pendiente',
          REJECTED: 'Pago rechazado: pedido cancelado',
        }[outcome],
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
