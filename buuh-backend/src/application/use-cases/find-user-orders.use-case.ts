import { Injectable, Inject } from '@nestjs/common';
import { IOrderRepository } from '../../domain/repositories/order.repository.interface';

@Injectable()
export class FindUserOrdersUseCase {
  constructor(
    @Inject('IOrderRepository')
    private readonly orderRepository: IOrderRepository,
  ) {}

  async execute(userId: string) {
    // Aquí usamos un método que filtre por userId en tu repositorio
    return await this.orderRepository.findByUserId(userId);
  }
}