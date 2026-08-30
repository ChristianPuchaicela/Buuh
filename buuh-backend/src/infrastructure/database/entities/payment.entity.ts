import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToOne, CreateDateColumn } from 'typeorm';
import { Order } from './order.entity';
import { PaymentMethod } from '../../../domain/enums/app-enums';
// 1. IMPORTANTE: Importar la entidad de evidencia
import { PaymentEvidence } from './payment-evidence.entity'; 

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

  @Column({ nullable: true })
  external_reference: string;

  // 2. IMPORTANTE: Agregar esta relación inversa
  // Esto permite acceder a payment.evidence
  @OneToOne(() => PaymentEvidence, (evidence) => evidence.payment)
  evidence: PaymentEvidence;

  @CreateDateColumn()
  created_at: Date;
}