import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Payment } from './payment.entity';

@Entity('payment_evidences')
export class PaymentEvidence {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => Payment)
  @JoinColumn()
  payment: Payment;

  @Column()
  s3_key: string;

  @Column()
  s3_bucket: string;

  @Column({ nullable: true })
  user_note: string;

  @Column({ type: 'uuid', nullable: true })
  verified_by_admin_id: string;

  @CreateDateColumn()
  uploaded_at: Date;
}