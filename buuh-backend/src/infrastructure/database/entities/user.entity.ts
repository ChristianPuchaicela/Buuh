import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { UserRole } from '../../../domain/enums/app-enums';
import { Order } from './order.entity';
import { WishlistItem } from './wishlist.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({ select: false })
  password_hash: string;

  @Column()
  full_name: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.CUSTOMER })
  role: UserRole;

  @Column({ default: false })
  is_vip: boolean;

  // Obsoletas desde la spec 016 (el límite de login es por IP + correo, en
  // memoria). select: false para que no salgan en las respuestas de pedidos.
  @Column({ default: 0, select: false })
  failed_login_attempts: number;

  @Column({ type: 'timestamp', nullable: true, select: false })
  lockout_until: Date;

  @OneToMany(() => Order, (order) => order.user)
  orders: Order[];

  @OneToMany(() => WishlistItem, (item) => item.user, { cascade: true })
  wishlist_items: WishlistItem[];

  @CreateDateColumn()
  created_at: Date;
}