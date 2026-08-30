import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export enum AuditActionType {
  LOGIN_FAILED = 'LOGIN_FAILED',
  ADMIN_ACTION = 'ADMIN_ACTION',
  SENSITIVE_DATA_CHANGE = 'SENSITIVE_DATA_CHANGE',
  ORDER_STATUS_CHANGE = 'ORDER_STATUS_CHANGE',
  HTTP_REQUEST = 'HTTP_REQUEST' // <--- Agregamos este para capturar todo lo demás
}

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  user_id: string; // Guardamos solo el ID para no complicar relaciones si borran el usuario

  @Column({ type: 'enum', enum: AuditActionType, default: AuditActionType.HTTP_REQUEST })
  action_type: AuditActionType;

  @Column()
  ip_address: string;

  @Column()
  resource_affected: string; // Ej: /orders/123/ship

  @Column({ type: 'jsonb', nullable: true })
  details: any; // Guardamos el Body o el resultado

  @CreateDateColumn()
  timestamp: Date;

}