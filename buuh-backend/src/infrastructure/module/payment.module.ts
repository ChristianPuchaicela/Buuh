import { Module } from '@nestjs/common';
import { PaymentController } from '../../presentation/controllers/payment.controller';
import { UploadPaymentEvidenceUseCase } from '../../application/use-cases/upload-payment-evidence.use-case';
import { S3Service } from '../services/s3.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AdminVerifyPaymentUseCase } from '../../application/use-cases/admin-verify-payment.use-case';
import { CreateDeunaPaymentUseCase } from '../../application/use-cases/create-deuna-payment.use-case';
import { GetPaymentStatusUseCase } from '../../application/use-cases/get-payment-status.use-case';
import { HandlePaymentWebhookUseCase } from '../../application/use-cases/handle-payment-webhook.use-case';
import { SimulatePaymentWebhookUseCase } from '../../application/use-cases/simulate-payment-webhook.use-case';
import { PAYMENT_GATEWAY } from '../../application/ports/payment-gateway.port';
import { createPaymentGateway } from '../payment-gateways/payment-gateway.factory';

@Module({
  imports: [ConfigModule], // Necesario para leer .env en S3Service
  controllers: [PaymentController],
  providers: [
    UploadPaymentEvidenceUseCase,
    S3Service,
    AdminVerifyPaymentUseCase,
    // Pasarela de cobro dinámico (spec 009): null si PAYMENT_PROVIDER no está
    // configurado; lanza (y el backend no arranca) si es 'fake' en producción.
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createPaymentGateway({
          PAYMENT_PROVIDER: config.get<string>('PAYMENT_PROVIDER'),
          NODE_ENV: config.get<string>('NODE_ENV'),
          FAKE_DEUNA_WEBHOOK_SECRET: config.get<string>('FAKE_DEUNA_WEBHOOK_SECRET'),
          DEUNA_CHARGE_TTL_MINUTES: config.get<string>('DEUNA_CHARGE_TTL_MINUTES'),
        }),
    },
    CreateDeunaPaymentUseCase,
    GetPaymentStatusUseCase,
    HandlePaymentWebhookUseCase,
    SimulatePaymentWebhookUseCase,
  ],
})
export class PaymentModule {}
