import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, Index } from 'typeorm';
import { Product } from './product.entity';

/**
 * Imagen de producto guardada en Postgres (spec 013). Siempre es un WebP
 * generado por el servidor (nunca el archivo original subido), sin metadatos.
 * Se sirve públicamente en GET /imagenes/:id con caché inmutable.
 */
@Entity('product_images')
export class ProductImage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Binario de la imagen. select: false → nunca viaja en consultas normales,
  // solo cuando se sirve la imagen.
  @Column({ type: 'bytea', select: false })
  data: Buffer;

  @Column({ type: 'varchar' })
  mime: string;

  @Column({ type: 'int' })
  width: number;

  @Column({ type: 'int' })
  height: number;

  @Column({ type: 'int' })
  size_bytes: number;

  // Hash del contenido: se usa como ETag.
  @Column({ type: 'varchar', length: 64 })
  sha256: string;

  // null mientras la imagen fue subida pero el producto aún no se guardó.
  @Index()
  @ManyToOne(() => Product, { nullable: true, onDelete: 'CASCADE' })
  product: Product | null;

  @Column({ type: 'uuid', nullable: true })
  uploaded_by_id: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
