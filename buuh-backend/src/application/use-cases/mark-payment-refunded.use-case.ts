import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { PaymentStatus } from '../../domain/enums/app-enums';

/**
 * El admin marca como devuelto el dinero de un pago que no se pudo cumplir
 * (REFUND_PENDING → REFUNDED). Spec 014.
 */
@Injectable()
export class MarkPaymentRefundedUseCase {
  constructor(private readonly dataSource: DataSource) {}

  async execute(paymentId: string, note?: string | null) {
    const manager = this.dataSource.manager;
    const payment = await manager.findOne(Payment, { where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Pago no encontrado');

    const changes: Partial<Payment> = { status: PaymentStatus.REFUNDED, refunded_at: new Date() };
    const trimmed = note?.trim();
    if (trimmed) changes.admin_note = trimmed;

    const result = await manager.update(Payment, { id: paymentId, status: PaymentStatus.REFUND_PENDING }, changes);
    if (!result.affected) throw new ConflictException('Este pago no tiene un reembolso pendiente');

    return { id: paymentId, status: PaymentStatus.REFUNDED };
  }
}
