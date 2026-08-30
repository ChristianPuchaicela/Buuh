import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderController } from '../../presentation/controllers/order.controller';
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';
import { TypeOrmOrderRepository } from '../repositories/typeorm-order.repository';
import { IOrderRepository } from '../../domain/repositories/order.repository.interface';
import { Order } from '../database/entities/order.entity';
import { ShippingRate } from '../database/entities/shipping-rate.entity';
import { Product } from '../database/entities/product.entity';
import { ShipOrderUseCase } from 'src/application/use-cases/ship-order.use-case';
import { AuthModule } from './auth.module';
import { ShippingModule } from './shipping.module';
import { FindAllOrdersUseCase } from '../../application/use-cases/find-all-orders.use-case';
import { FindUserOrdersUseCase } from '../../application/use-cases/find-user-orders.use-case';
import { UpdateOrderStatusUseCase } from 'src/application/use-cases/update-order-status.use-case';

@Module({
  imports: [
      TypeOrmModule.forFeature([Order, ShippingRate, Product]),
      AuthModule,
      ShippingModule
  ],
  controllers: [OrderController],
  providers: [
    CreateOrderUseCase, ShipOrderUseCase, FindAllOrdersUseCase, UpdateOrderStatusUseCase, FindUserOrdersUseCase,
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