import { ProductGender } from 'src/domain/enums/app-enums';
import { Entity, PrimaryGeneratedColumn, Column, Check } from 'typeorm';

// El stock nunca puede quedar negativo (spec 014).
@Check('CHK_products_stock_non_negative', '"stock" >= 0')
@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  slug: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 }) 
  price: number;

  @Column()
  size: string;

  @Column()
  brand: string;

  @Column({ default: 1 }) 
  stock: number; 

  @Column({ type: 'jsonb', default: [] })
  images_urls: string[];

  @Column({ default: true })
  is_active: boolean;
  @Column({ type:'text', nullable: true })
  description: string;

  @Column({
  type: 'enum',
  enum: ProductGender,
  default: ProductGender.UNISEX
  })
  gender: ProductGender;
}