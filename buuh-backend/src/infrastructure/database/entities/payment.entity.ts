import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToOne, CreateDateColumn, Index } from 'typeorm';
import { Order } from './order.entity';
import { PaymentMethod, PaymentStatus } from '../../../domain/enums/app-enums';
import { PaymentEvidence } from './payment-evidence.entity';

// Idempotencia del webhook a nivel de base de datos (spec 009): una misma
// referencia de un proveedor solo puede existir una vez.
@Index('UQ_payments_provider_reference', ['provider', 'external_reference'], {
  unique: true,
  where: '"provider" IS NOT NULL AND "external_reference" IS NOT NULL',
})
@Index('IDX_payments_order', ['order']) // spec 016, H11
@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Order, (order) => order.payments)
  order: Order;

  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  // Transferencia: código que digita el cliente. Deuna: referencia del cobro
  // en el proveedor (clave para casar el webhook).
  @Column({ nullable: true })
  external_reference: string;

  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  // Proveedor del cobro dinámico ('fake', 'pagomedios', ...). null en pagos manuales.
  @Column({ type: 'varchar', nullable: true })
  provider: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  expires_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  paid_at: Date | null;

  // Nota del admin al aprobar, rechazar o reembolsar (spec 014).
  @Column({ type: 'varchar', length: 500, nullable: true })
  admin_note: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  refunded_at: Date | null;

  // QR (URL data:/https:) y deeplink del cobro vigente, para volver a
  // mostrarlo. select: false → no viajan en GET /orders (spec 009, ajuste 5).
  @Column({ type: 'text', nullable: true, select: false })
  qr_payload: string | null;

  @Column({ type: 'text', nullable: true, select: false })
  deeplink: string | null;

  @OneToOne(() => PaymentEvidence, (evidence) => evidence.payment)
  evidence: PaymentEvidence;

  @CreateDateColumn()
  created_at: Date;
}
