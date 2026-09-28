import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, Index } from 'typeorm';
import { Payment } from './payment.entity';
import { PaymentEventType } from '../../../domain/enums/app-enums';

/**
 * Registro de auditoría de cada notificación (webhook) de un proveedor de
 * pagos, incluidas las rechazadas y las anomalías (spec 009). El payload se
 * guarda SANITIZADO por el adaptador: sin datos personales del pagador ni tokens.
 */
@Index('IDX_payment_events_payment', ['payment']) // spec 016, H11
@Entity('payment_events')
export class PaymentEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Payment, { nullable: true, onDelete: 'SET NULL' })
  payment: Payment | null;

  @Column({ type: 'varchar' })
  provider: string;

  @Column({ type: 'varchar', nullable: true })
  provider_reference: string | null;

  @Column({ type: 'enum', enum: PaymentEventType })
  type: PaymentEventType;

  @Column({ type: 'jsonb', nullable: true })
  payload_sanitized: Record<string, unknown> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  received_at: Date;
}
