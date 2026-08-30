import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { OrderStatus } from '../../domain/enums/app-enums';

@Injectable()
export class ShipOrderUseCase {
  constructor(private readonly dataSource: DataSource) {}

  async execute(orderId: string, trackingNumber: string) {
    const orderRepo = this.dataSource.getRepository(Order);
    
    const order = await orderRepo.findOne({ where: { id: orderId } });

    if (!order) {
        throw new NotFoundException('Orden no encontrada');
    }

    if (order.status !== OrderStatus.PAID) {
        throw new BadRequestException('Solo se pueden enviar órdenes que estén PAGADAS');
    }

    order.status = OrderStatus.SHIPPED;
    order.tracking_number = trackingNumber;

    return orderRepo.save(order);
  }
}