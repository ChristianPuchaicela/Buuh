import { Injectable } from '@nestjs/common';
import { OrderStatus } from '../../domain/enums/app-enums';
import { UpdateOrderStatusUseCase } from './update-order-status.use-case';

/**
 * PATCH /pedidos/:id/enviar. Mismo camino que PATCH /pedidos/:id/estado con
 * SHIPPED: pasa por la máquina de estados (spec 014).
 */
@Injectable()
export class ShipOrderUseCase {
  constructor(private readonly updateOrderStatus: UpdateOrderStatusUseCase) {}

  execute(orderId: string, trackingNumber: string) {
    return this.updateOrderStatus.execute(orderId, OrderStatus.SHIPPED, trackingNumber);
  }
}
