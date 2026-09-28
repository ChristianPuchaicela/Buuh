// Lista única de entidades de TypeORM: la usan AppModule (runtime) y
// data-source.ts (CLI de migraciones), para que nunca diverjan.
import { User } from './user.entity';
import { Product } from './product.entity';
import { Order } from './order.entity';
import { OrderItem } from './order-item.entity';
import { Payment } from './payment.entity';
import { PaymentEvidence } from './payment-evidence.entity';
import { PaymentEvent } from './payment-event.entity';
import { ProductImage } from './product-image.entity';
import { AuditLog } from './audit-log.entity';
import { ShippingRate } from './shipping-rate.entity';
import { WishlistItem } from './wishlist.entity';

export const ENTITIES = [
  User,
  Product,
  Order,
  OrderItem,
  Payment,
  PaymentEvidence,
  PaymentEvent,
  AuditLog,
  ShippingRate,
  WishlistItem,
  ProductImage,
];
