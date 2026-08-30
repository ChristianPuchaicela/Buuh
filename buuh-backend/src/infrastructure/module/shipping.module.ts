import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShippingRate } from '../database/entities/shipping-rate.entity';
import { ShippingController } from '../../presentation/controllers/shipping.controller';
import { ShippingService } from '../services/shipping.service';

@Module({
  imports: [TypeOrmModule.forFeature([ShippingRate])],
  controllers: [ShippingController],
  providers: [ShippingService],
  exports: [ShippingService],
})
export class ShippingModule {}
