import { Module } from '@nestjs/common';
import { PaymentController } from '../../presentation/controllers/payment.controller';
import { UploadPaymentEvidenceUseCase } from '../../application/use-cases/upload-payment-evidence.use-case';
import { S3Service } from '../services/s3.service';
import { ConfigModule } from '@nestjs/config';
import { AdminVerifyPaymentUseCase } from '../../application/use-cases/admin-verify-payment.use-case';

@Module({
  imports: [ConfigModule], // Necesario para leer .env en S3Service
  controllers: [PaymentController],
  providers: [UploadPaymentEvidenceUseCase, S3Service, AdminVerifyPaymentUseCase],
})
export class PaymentModule {}