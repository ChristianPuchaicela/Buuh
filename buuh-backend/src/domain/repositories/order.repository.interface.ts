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

  // Panel del admin (spec 016, H12): trabajo abierto completo e historial paginado.
  abstract findOpenForAdmin(): Promise<Order[]>;
  abstract findHistoryPaginated(page: number, limit: number): Promise<PaginatedResult<Order>>;
  /** Pedidos con pagos cuyo número de comprobante normalizado está en `references`. */
  abstract findOrderIdsByReferences(references: string[]): Promise<{ reference: string; orderId: string }[]>;
  abstract summary(): Promise<OrdersSummary>;
}

export interface OrdersSummary {
  total: number;
  por_estado: Record<string, number>;
  ingresos: string;
  reembolsos_pendientes: number;
}