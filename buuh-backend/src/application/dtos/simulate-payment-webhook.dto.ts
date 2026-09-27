import { IsIn, IsNumber, IsOptional, Min } from 'class-validator';
import type { ProviderPaymentStatus } from '../ports/payment-gateway.port';

/** Body de la simulación de webhook en desarrollo (spec 009, ajuste 7). */
export class SimulatePaymentWebhookDto {
  @IsOptional()
  @IsIn(['APPROVED', 'FAILED', 'EXPIRED'])
  status?: ProviderPaymentStatus;

  /** Para probar el caso de monto distinto; por defecto, el monto del cobro. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;
}
