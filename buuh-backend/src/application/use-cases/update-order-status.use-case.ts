import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { OrderStatus } from '../../domain/enums/app-enums';
import { Product } from '../../infrastructure/database/entities/product.entity';

@Injectable()
export class UpdateOrderStatusUseCase {
  private readonly logger = new Logger(UpdateOrderStatusUseCase.name);

  constructor(private readonly dataSource: DataSource) {}

  async execute(orderId: string, newStatus: OrderStatus, tracking_number?: string) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const order = await queryRunner.manager.findOne(Order, {
        where: { id: orderId },
        relations: ['items', 'items.product']
      });

      if (!order) {
        throw new NotFoundException('Orden no encontrada');
      }

      const validTransitions: Record<OrderStatus, OrderStatus[]> = {
        [OrderStatus.PENDING_PAYMENT]: [OrderStatus.WAITING_PROOF, OrderStatus.CANCELLED],
        [OrderStatus.WAITING_PROOF]: [OrderStatus.VERIFYING_PAYMENT, OrderStatus.CANCELLED],
        [OrderStatus.VERIFYING_PAYMENT]: [OrderStatus.PAID, OrderStatus.CANCELLED],
        [OrderStatus.PAID]: [OrderStatus.SHIPPED],
        [OrderStatus.SHIPPED]: [OrderStatus.COMPLETED],
        [OrderStatus.COMPLETED]: [],
        [OrderStatus.CANCELLED]: [],
      };

      const allowed = validTransitions[order.status] || [];

      if (!allowed.includes(newStatus)) {
        throw new BadRequestException(
          `No se puede cambiar de ${order.status} a ${newStatus}`,
        );
      }

      // 🔄 Si se cancela, restaurar el stock
      if (newStatus === OrderStatus.CANCELLED && order.items) {
        for (const item of order.items) {
          const product = await queryRunner.manager.findOne(Product, {
            where: { id: item.product.id }
          });
          
          if (product) {
            product.stock += item.quantity;
            await queryRunner.manager.save(product);
            this.logger.log(`Stock restaurado para ${product.name}: +${item.quantity}`);
          }
        }
      }

      const previousStatus = order.status;
      order.status = newStatus;

      if (tracking_number) {
        order.tracking_number = tracking_number;
      }

      await queryRunner.manager.save(order);
      await queryRunner.commitTransaction();

      return {
        message: newStatus === OrderStatus.CANCELLED ? 'Orden cancelada - Stock restaurado' : 'Estado de la orden actualizado',
        id: order.id,
        previous_status: previousStatus,
        new_status: newStatus,
        tracking_number: order.tracking_number || null
      };

    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
