import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, CreateDateColumn, Index } from 'typeorm';
import { User } from './user.entity';
import { CancellationReason, OrderStatus } from '../../../domain/enums/app-enums';
import { OrderItem } from './order-item.entity';
import { Payment } from './payment.entity';

// Pedido abierto por cliente (límite de 1) y vencimiento de sin pagar (spec 014).
@Index('IDX_orders_open_by_user', ['user'], { where: `"status" IN ('PENDING_PAYMENT', 'VERIFYING_PAYMENT')` })
@Index('IDX_orders_pending_created', ['created_at'], { where: `"status" = 'PENDING_PAYMENT'` })
// Pedidos de un cliente y panel del admin ordenado por fecha (spec 016, H11).
@Index('IDX_orders_user', ['user'])
@Index('IDX_orders_created', ['created_at'])
@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, (user) => user.orders)
  user: User;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  subtotal: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  shipping_cost: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  total_amount: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  discount_applied: number;

  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING_PAYMENT })
  status: OrderStatus;

  @Column({ type: 'jsonb' })
  shipping_address_snapshot: any;

  @Column({ nullable: true })
  tracking_number: string;

  // true mientras el stock de sus prendas está descontado (PAID, SHIPPED,
  // COMPLETED). Evita descontar o devolver dos veces (spec 014).
  @Column({ type: 'boolean', default: false })
  stock_reserved: boolean;

  @Column({ type: 'enum', enum: CancellationReason, nullable: true })
  cancellation_reason: CancellationReason | null;

  // Motivo que escribe el admin; lo ve el cliente.
  @Column({ type: 'varchar', length: 500, nullable: true })
  cancellation_note: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelled_at: Date | null;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: OrderItem[];

  @OneToMany(() => Payment, (payment) => payment.order)
  payments: Payment[];

  @CreateDateColumn()
  created_at: Date;
}