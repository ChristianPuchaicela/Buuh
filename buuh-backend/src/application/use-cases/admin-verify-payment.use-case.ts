import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { OrderStatus, PaymentStatus } from '../../domain/enums/app-enums';
import { PaymentEvidence } from '../../infrastructure/database/entities/payment-evidence.entity';
import { Product } from '../../infrastructure/database/entities/product.entity';

@Injectable()
export class AdminVerifyPaymentUseCase {
  private readonly logger = new Logger(AdminVerifyPaymentUseCase.name);

  constructor(private readonly dataSource: DataSource) {}

  async execute(paymentId: string, isApproved: boolean, adminNote?: string) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Buscar el Pago y la Orden relacionada con sus items
      const payment = await queryRunner.manager.findOne(Payment, {
        where: { id: paymentId },
        relations: ['order', 'order.items', 'order.items.product', 'evidence'],
      });

      if (!payment) throw new NotFoundException('Pago no encontrado');

      const order = payment.order;
      const evidence = payment.evidence;

      // 2. Lógica de Aprobación
      // Estado del pago coherente con el de los pagos Deuna (spec 009, ajuste 8).
      payment.status = isApproved ? PaymentStatus.APPROVED : PaymentStatus.FAILED;
      if (isApproved) payment.paid_at = new Date();
      await queryRunner.manager.save(Payment, payment);

      if (isApproved) {
        order.status = OrderStatus.PAID;
        // El stock ya fue restado en create-order, ahora está confirmado (permanente)
        this.logger.log(`Pago aprobado para orden ${order.id} - Stock retirado permanentemente`);
      } else {
        // ❌ Si se rechaza, RESTAURAR el stock
        order.status = OrderStatus.WAITING_PROOF;
        
        if (order.items && order.items.length > 0) {
          for (const item of order.items) {
            const product = await queryRunner.manager.findOne(Product, {
              where: { id: item.product.id }
            });
            
            if (product) {
              // Restaurar el stock
              product.stock += item.quantity;
              await queryRunner.manager.save(product);
              this.logger.log(`Stock restaurado para ${product.name}: +${item.quantity}`);
            }
          }
        }
      }

      // 3. Actualizar la Evidencia
      if (evidence) {
        evidence.user_note = adminNote || (isApproved ? 'Aprobado por Admin' : 'Rechazado, imagen ilegible');
        await queryRunner.manager.save(PaymentEvidence, evidence);
      }

      await queryRunner.manager.save(Order, order);
      await queryRunner.commitTransaction();

      return { 
        message: isApproved ? 'Pago Aprobado - Stock confirmado' : 'Pago Rechazado - Stock restaurado',
        new_status: order.status 
      };

    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}