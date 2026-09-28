import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, Index } from 'typeorm';
import { Order } from './order.entity';
import { Product } from './product.entity';

// Postgres no indexa solas las claves foráneas (spec 016, H11).
@Index('IDX_order_items_order', ['order'])
@Index('IDX_order_items_product', ['product'])
@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Order, (order) => order.items)
  order: Order;

  @ManyToOne(() => Product)
  product: Product;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price_at_moment: number;

  @Column({ type: 'int', default: 1 })
  quantity: number;
}