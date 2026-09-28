import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderController } from '../../presentation/controllers/order.controller';
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';
import { TypeOrmOrderRepository } from '../repositories/typeorm-order.repository';
import { IOrderRepository } from '../../domain/repositories/order.repository.interface';
import { Order } from '../database/entities/order.entity';
import { ShippingRate } from '../database/entities/shipping-rate.entity';
import { Product } from '../database/entities/product.entity';
import { ShipOrderUseCase } from '../../application/use-cases/ship-order.use-case';
import { AuthModule } from './auth.module';
import { ShippingModule } from './shipping.module';
import { FindAllOrdersUseCase } from '../../application/use-cases/find-all-orders.use-case';
import { FindUserOrdersUseCase } from '../../application/use-cases/find-user-orders.use-case';
import { UpdateOrderStatusUseCase } from '../../application/use-cases/update-order-status.use-case';
import { CancelOrderUseCase } from '../../application/use-cases/cancel-order.use-case';
import { AdminOrdersUseCase } from '../../application/use-cases/admin-orders.use-case';
import { ExpireUnpaidOrdersUseCase } from '../../application/use-cases/expire-unpaid-orders.use-case';
import { OrderTransitionService } from '../../application/services/order-transition.service';

@Module({
  imports: [
      TypeOrmModule.forFeature([Order, ShippingRate, Product]),
      AuthModule,
      ShippingModule
  ],
  controllers: [OrderController],
  providers: [
    CreateOrderUseCase, ShipOrderUseCase, FindAllOrdersUseCase, UpdateOrderStatusUseCase, FindUserOrdersUseCase,
    OrderTransitionService, // máquina de estados del pedido (spec 014); sin estado propio
    CancelOrderUseCase,
    AdminOrdersUseCase, // panel del admin paginado (spec 016)
    ExpireUnpaidOrdersUseCase, // vence pedidos sin pagar a las 24 h

    {
      provide: 'IOrderRepository',
      useClass: TypeOrmOrderRepository,
    },
    {
      provide: IOrderRepository,
      useClass: TypeOrmOrderRepository,
    },
  ],
})
export class OrderModule {}