import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

// SOLUCIÓN 1: Cambiar '..' por '.' en todas las importaciones
import { User } from './infrastructure/database/entities/user.entity';
import { Product } from './infrastructure/database/entities/product.entity';
import { Order } from './infrastructure/database/entities/order.entity';
import { OrderItem } from './infrastructure/database/entities/order-item.entity';
import { Payment } from './infrastructure/database/entities/payment.entity';
import { PaymentEvidence } from './infrastructure/database/entities/payment-evidence.entity';
//Auditoria
import { AuditLog } from './infrastructure/database/entities/audit-log.entity';

import { ShippingRate } from './infrastructure/database/entities/shipping-rate.entity';
import { WishlistItem } from './infrastructure/database/entities/wishlist.entity';
import { ProductModule } from './infrastructure/module/product.module';
import { OrderModule } from './infrastructure/module/order.module';
import { WishlistModule } from './infrastructure/module/wishlist.module';
import { ShippingModule } from './infrastructure/module/shipping.module';
import { PaymentModule } from './infrastructure/module/payment.module';
import { AuthModule } from './infrastructure/module/auth.module';
import { AuditModule } from './infrastructure/module/audit.module';
@Module({
  imports: [
    // 1. Configuración global
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    // 1.b Límite global de peticiones por IP (protección base contra fuerza bruta / scraping)
    ThrottlerModule.forRoot([
      {
        ttl: 60_000, // 1 minuto
        limit: 100, // 100 peticiones por IP por minuto
      },
    ]),

    // 2. Base de Datos UNIFICADA
    TypeOrmModule.forRoot({
      type: 'postgres',
      // Railway inyecta DATABASE_URL automáticamente si la vinculas
      url: process.env.DATABASE_URL, 
      
      // Fallback a variables individuales si DATABASE_URL no existe
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,

      // Lista explícita de entidades que ya importaste
      entities: [
        User, Product, Order, OrderItem, 
        Payment, PaymentEvidence, AuditLog, ShippingRate, WishlistItem
      ],
      
      // Configuraciones de Producción
      synchronize: false, // Cámbialo a true SOLO la primera vez si la DB está vacía, luego false
      logging: true,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      
      // Reintentos para evitar el ECONNREFUSED inicial
      retryAttempts: 5,
      retryDelay: 3000,
    }),

    // 3. Módulos de la Aplicación
    AuthModule, 
    ProductModule, 
    OrderModule, 
    PaymentModule, 
    WishlistModule, 
    ShippingModule,
    // Módulo de Auditoría
    AuditModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}