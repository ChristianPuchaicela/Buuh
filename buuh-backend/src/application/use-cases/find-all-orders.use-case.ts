import { Injectable, Inject } from '@nestjs/common';
import { IOrderRepository } from '../../domain/repositories/order.repository.interface';

@Injectable()
export class FindAllOrdersUseCase {
  constructor(
    private readonly orderRepository: IOrderRepository,
  ) {}

  // Opt-in: sin page/limit devuelve el listado completo, tal como siempre
  // (lo necesitan el dashboard y el tablero de triage del admin, que agregan
  // y agrupan sobre todas las órdenes a la vez).
  async execute(page?: number, limit?: number) {
    if (page && limit) {
      const { data, total } = await this.orderRepository.findAllPaginated(page, limit);
      return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
    }

    return this.orderRepository.findAll();
  }
}
