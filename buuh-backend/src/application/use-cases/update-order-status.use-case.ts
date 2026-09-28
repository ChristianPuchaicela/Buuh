import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { OrderStatus } from '../../domain/enums/app-enums';
import { OrderTransitionService } from '../services/order-transition.service';

// Estados a los que el admin mueve un pedido con este endpoint y desde dónde
// (spec 014). Pagar, rechazar y cancelar tienen sus propios endpoints porque
// llevan efectos (stock, pago, motivo).
const LOGISTICS: Partial<Record<OrderStatus, OrderStatus>> = {
  [OrderStatus.SHIPPED]: OrderStatus.PAID,
  [OrderStatus.COMPLETED]: OrderStatus.SHIPPED,
};

@Injectable()
export class UpdateOrderStatusUseCase {
  constructor(
    private readonly dataSource: DataSource,
    private readonly transitions: OrderTransitionService,
  ) {}

  async execute(orderId: string, newStatus: OrderStatus, tracking_number?: string) {
    const from = LOGISTICS[newStatus];
    if (!from) {
      const hint =
        newStatus === OrderStatus.PAID
          ? 'Para marcar un pedido como pagado, aprueba su pago'
          : newStatus === OrderStatus.CANCELLED
            ? 'Para cancelar, usa "Cancelar pedido" o "Rechazar pago"'
            : `No se puede cambiar un pedido a ${newStatus} manualmente`;
      throw new BadRequestException(hint);
    }

    const tracking = tracking_number?.trim();
    if (newStatus === OrderStatus.SHIPPED && !tracking) {
      throw new BadRequestException('Ingresa el número de guía para marcar el pedido como enviado');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const order = await queryRunner.manager.findOne(Order, { where: { id: orderId } });
      if (!order) throw new NotFoundException('Orden no encontrada');

      const moved = await this.transitions.transition(queryRunner.manager, orderId, [from], newStatus, {
        ...(tracking ? { tracking_number: tracking } : {}),
      });
      if (!moved) {
        throw new ConflictException(`No se puede cambiar de ${order.status} a ${newStatus}`);
      }

      await queryRunner.commitTransaction();

      return {
        message: 'Estado de la orden actualizado',
        id: order.id,
        previous_status: order.status,
        new_status: newStatus,
        tracking_number: tracking ?? order.tracking_number ?? null,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
