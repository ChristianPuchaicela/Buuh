import { IsEnum, IsOptional, IsString } from 'class-validator';
import { OrderStatus } from '../../domain/enums/app-enums';

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @IsString()
  @IsOptional()
  tracking_number?: string;
}
