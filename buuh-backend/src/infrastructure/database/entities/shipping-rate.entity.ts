import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('shipping_rates')
export class ShippingRate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  province: string;

  @Column()
  city: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  cost: number;

  @Column({ default: true })
  is_active: boolean;
}