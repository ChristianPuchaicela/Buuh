import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Order } from '../database/entities/order.entity';
import { ShippingRate } from '../database/entities/shipping-rate.entity';
import { IOrderRepository, OrdersSummary } from '../../domain/repositories/order.repository.interface';
import { OrderStatus, PaymentStatus } from '../../domain/enums/app-enums';
import { PaginatedResult } from '../../domain/repositories/product.repository.interface';

@Injectable()
export class TypeOrmOrderRepository implements IOrderRepository {
  constructor(
    @InjectRepository(Order)
    private readonly repository: Repository<Order>, // <--- ASEGURAMOS QUE SE LLAME "repository"

    @InjectRepository(ShippingRate)
    private readonly shippingRepository: Repository<ShippingRate>,
  ) {}

  async create(order: Order): Promise<Order> {
    return this.repository.save(order);
  }

  // MÉTODO NUEVO PARA EL ADMIN
  async findAll(): Promise<Order[]> {
    return this.repository.find({
      relations: ['items', 'items.product', 'user', 'payments', 'payments.evidence'],
      order: { created_at: 'DESC' }
    });
  }

  async findAllPaginated(page: number, limit: number): Promise<PaginatedResult<Order>> {
    const [data, total] = await this.repository.findAndCount({
      relations: ['items', 'items.product', 'user', 'payments', 'payments.evidence'],
      order: { created_at: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data, total };
  }

  async findShippingRate(province: string, city: string): Promise<ShippingRate | null> {
    return this.shippingRepository.findOne({ 
        where: { province, city, is_active: true } 
    });
  }
  async findById(id: string): Promise<Order | null> {
    return this.repository.findOne({ 
        where: { id },
        relations: ['items', 'items.product', 'user', 'payments', 'payments.evidence']
    });
  }
  async save(order: Order): Promise<Order> {
    return this.repository.save(order);
  }
  
  async findByUserId(userId: string): Promise<Order[]> {
    return this.repository.find({
      where: { user: { id: userId } },
      relations: ['items', 'items.product', 'payments', 'payments.evidence'],
      order: { created_at: 'DESC' }
    });
  }

  // ── Panel del admin (spec 016, H12) ──────────────────────────────────────

  private withRelations(): SelectQueryBuilder<Order> {
    return this.repository
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.items', 'items')
      .leftJoinAndSelect('items.product', 'product')
      .leftJoinAndSelect('o.user', 'user')
      .leftJoinAndSelect('o.payments', 'payments')
      .leftJoinAndSelect('payments.evidence', 'evidence');
  }

  private static readonly HAS_REFUND_PENDING = `EXISTS (SELECT 1 FROM "payments" rp WHERE rp."orderId" = o.id AND rp.status = '${PaymentStatus.REFUND_PENDING}')`;

  /** Trabajo abierto: sin pagar, en verificación, pagado, enviado y cancelados con reembolso pendiente. */
  async findOpenForAdmin(): Promise<Order[]> {
    const open = [OrderStatus.PENDING_PAYMENT, OrderStatus.VERIFYING_PAYMENT, OrderStatus.PAID, OrderStatus.SHIPPED];
    return this.withRelations()
      .where('o.status IN (:...open)', { open })
      .orWhere(`(o.status = :cancelled AND ${TypeOrmOrderRepository.HAS_REFUND_PENDING})`, { cancelled: OrderStatus.CANCELLED })
      .orderBy('o.created_at', 'DESC')
      .getMany();
  }

  /** Historial cerrado (completados y cancelados sin reembolso pendiente), paginado. */
  async findHistoryPaginated(page: number, limit: number): Promise<PaginatedResult<Order>> {
    const closed = [OrderStatus.COMPLETED, OrderStatus.CANCELLED, OrderStatus.WAITING_PROOF];
    const [data, total] = await this.withRelations()
      .where('o.status IN (:...closed)', { closed })
      .andWhere(`NOT ${TypeOrmOrderRepository.HAS_REFUND_PENDING}`)
      .orderBy('o.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return { data, total };
  }

  async findOrderIdsByReferences(references: string[]): Promise<{ reference: string; orderId: string }[]> {
    if (!references.length) return [];
    return this.repository.manager.query(
      `SELECT DISTINCT upper(regexp_replace(external_reference, '[[:space:]-]', '', 'g')) AS reference, "orderId" AS "orderId"
         FROM "payments"
        WHERE external_reference IS NOT NULL
          AND upper(regexp_replace(external_reference, '[[:space:]-]', '', 'g')) = ANY($1)`,
      [references],
    );
  }

  async summary(): Promise<OrdersSummary> {
    const rows: { status: string; count: string; amount: string }[] = await this.repository.manager.query(
      `SELECT status, count(*) AS count, coalesce(sum(total_amount), 0) AS amount FROM "orders" GROUP BY status`,
    );
    const [{ count: refunds }] = await this.repository.manager.query(
      `SELECT count(*) AS count FROM "payments" WHERE status = $1`,
      [PaymentStatus.REFUND_PENDING],
    );
    const paid = [OrderStatus.PAID, OrderStatus.SHIPPED, OrderStatus.COMPLETED] as string[];
    return {
      total: rows.reduce((sum, r) => sum + Number(r.count), 0),
      por_estado: Object.fromEntries(rows.map((r) => [r.status, Number(r.count)])),
      ingresos: rows.filter((r) => paid.includes(r.status)).reduce((sum, r) => sum + Number(r.amount), 0).toFixed(2),
      reembolsos_pendientes: Number(refunds),
    };
  }
}
