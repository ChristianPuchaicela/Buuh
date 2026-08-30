import { Order } from '../../infrastructure/database/entities/order.entity';
import { ShippingRate } from '../../infrastructure/database/entities/shipping-rate.entity';
import { PaginatedResult } from './product.repository.interface';

export abstract class IOrderRepository {
  abstract create(order: Order): Promise<Order>;
  abstract findShippingRate(province: string, city: string): Promise<ShippingRate | null>;
  abstract findAll(): Promise<Order[]>;
  // Opt-in: findAll() sigue devolviendo todo (lo necesitan el dashboard y el
  // tablero de triage del admin, que agregan y agrupan sobre el listado completo).
  abstract findAllPaginated(page: number, limit: number): Promise<PaginatedResult<Order>>;
  abstract findById(id: string): Promise<Order | null>;
  abstract save(order: Order): Promise<Order>;
  abstract findByUserId(userId: string): Promise<Order[]>;
}