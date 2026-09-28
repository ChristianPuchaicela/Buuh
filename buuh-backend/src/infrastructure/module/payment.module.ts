import { Module } from '@nestjs/common';
import { PaymentController } from '../../presentation/controllers/payment.controller';
import { RegisterPaymentReferenceUseCase } from '../../application/use-cases/register-payment-reference.use-case';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AdminVerifyPaymentUseCase } from '../../application/use-cases/admin-verify-payment.use-case';
import { CreateDeunaPaymentUseCase } from '../../application/use-cases/create-deuna-payment.use-case';
import { GetPaymentStatusUseCase } from '../../application/use-cases/get-payment-status.use-case';
import { HandlePaymentWebhookUseCase } from '../../application/use-cases/handle-payment-webhook.use-case';
import { SimulatePaymentWebhookUseCase } from '../../application/use-cases/simulate-payment-webhook.use-case';
import { PAYMENT_GATEWAY } from '../../application/ports/payment-gateway.port';
import { createPaymentGateway } from '../payment-gateways/payment-gateway.factory';
import { MarkPaymentRefundedUseCase } from '../../application/use-cases/mark-payment-refunded.use-case';
import { OrderTransitionService } from '../../application/services/order-transition.service';

@Module({
  imports: [ConfigModule], // PAYMENT_PROVIDER y demás variables de pagos
  controllers: [PaymentController],
  providers: [
    OrderTransitionService, // máquina de estados del pedido (spec 014); sin estado propio
    RegisterPaymentReferenceUseCase,
    AdminVerifyPaymentUseCase,
    MarkPaymentRefundedUseCase,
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
