import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../domain/enums/app-enums';

/**
 * Registra el número de comprobante de un pago manual (Deuna con QR estático o
 * transferencia). Spec 009, Fase 0, actualización 2026-09-27: la captura del
 * comprobante se envía por WhatsApp; la app NO recibe ni guarda imágenes, solo
 * la referencia, que el admin contrasta con WhatsApp y su banco/app Deuna.
 */
@Injectable()
export class RegisterPaymentReferenceUseCase {
  constructor(private readonly dataSource: DataSource) {}

  async execute(orderId: string, userId: string, transactionCode: string) {
    const reference = transactionCode?.trim();
    if (!reference) {
      throw new BadRequestException('Debes ingresar el número de comprobante o referencia de pago');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Buscar la Orden (con el dueño, para verificar pertenencia)
      const order = await queryRunner.manager.findOne(Order, {
        where: { id: orderId },
        relations: ['user'],
      });
      if (!order) throw new NotFoundException('Orden no encontrada');

      // 🔒 Solo el dueño del pedido puede registrar su pago
      if (order.user?.id !== userId) {
        throw new ForbiddenException('No tienes permisos sobre este pedido');
      }

      // Solo si está pendiente o esperando comprobante
      if (order.status !== OrderStatus.PENDING_PAYMENT && order.status !== OrderStatus.WAITING_PROOF) {
        throw new BadRequestException('Esta orden no está pendiente de pago');
      }

      // 2. Registro del pago manual, pendiente de verificación del admin
      const payment = new Payment();
      payment.order = order;
      payment.method = PaymentMethod.BANK_TRANSFER; // Deuna estático incluido (spec 009, Fase 0)
      payment.amount = order.total_amount;
      payment.status = PaymentStatus.PENDING;
      payment.external_reference = reference;
      await queryRunner.manager.save(Payment, payment);

      // 3. La orden pasa a verificación
      order.status = OrderStatus.VERIFYING_PAYMENT;
      await queryRunner.manager.save(Order, order);

      await queryRunner.commitTransaction();

      return { message: 'Pago registrado. Esperando validación del admin.', reference };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
