import { HealthController } from './presentation/controllers/health.controller';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

import { ENTITIES } from './infrastructure/database/entities';
import { ProductModule } from './infrastructure/module/product.module';
import { OrderModule } from './infrastructure/module/order.module';
import { WishlistModule } from './infrastructure/module/wishlist.module';
import { ShippingModule } from './infrastructure/module/shipping.module';
import { PaymentModule } from './infrastructure/module/payment.module';
import { AuthModule } from './infrastructure/module/auth.module';
import { AuditModule } from './infrastructure/module/audit.module';
import { ImageModule } from './infrastructure/module/image.module';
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

      // Lista única de entidades (compartida con data-source.ts de la CLI)
      entities: ENTITIES,

      // Esquema gestionado con migraciones (spec 009): se aplican solas al
      // arrancar. La primera es una línea base que no hace nada en bases que
      // ya existían. Nunca volver a synchronize: true.
      migrations: [__dirname + '/infrastructure/database/migrations/*{.ts,.js}'],
      migrationsRun: true,
      synchronize: false,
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
    // Imágenes de producto guardadas en Postgres (spec 013)
    ImageModule,
  ],
  controllers: [HealthController], // GET /salud (spec 016)
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}