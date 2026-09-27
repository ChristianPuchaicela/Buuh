import { ForbiddenException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PAYMENT_GATEWAY, PaymentGateway, ProviderPaymentStatus } from '../ports/payment-gateway.port';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { UserRole } from '../../domain/enums/app-enums';
import { FAKE_SIGNATURE_HEADER, FakeDeunaGateway } from '../../infrastructure/payment-gateways/fake-deuna.gateway';
import { HandlePaymentWebhookUseCase, WebhookResult } from './handle-payment-webhook.use-case';

/**
 * SOLO DESARROLLO (spec 009, ajuste 7): simula que el proveedor confirma (o
 * rechaza) un cobro. Construye un webhook firmado y lo pasa por el MISMO caso
 * de uso que el webhook real, así se prueba el flujo completo sin credenciales.
 * Con otro proveedor o en producción responde 404, como si no existiera.
 */
@Injectable()
export class SimulatePaymentWebhookUseCase {
  constructor(
    private readonly dataSource: DataSource,
    private readonly webhookUseCase: HandlePaymentWebhookUseCase,
    @Optional() @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway | null,
  ) {}

  isAvailable(): boolean {
    return this.gateway instanceof FakeDeunaGateway && process.env.NODE_ENV !== 'production';
  }

  async execute(
    paymentId: string,
    user: { id: string; role: string },
    options: { status?: ProviderPaymentStatus; amount?: number } = {},
  ): Promise<WebhookResult> {
    if (!this.isAvailable()) throw new NotFoundException();
    const gateway = this.gateway as FakeDeunaGateway;

    const payment = await this.dataSource.manager.findOne(Payment, {
      where: { id: paymentId },
      relations: ['order', 'order.user'],
    });
    if (!payment || payment.provider !== gateway.provider || !payment.external_reference) {
      throw new NotFoundException('Pago no encontrado');
    }
    if (payment.order?.user?.id !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('No tienes permisos sobre este pago');
    }

    const body = JSON.stringify({
      reference: payment.external_reference,
      status: options.status ?? 'APPROVED',
      amount: options.amount ?? Number(payment.amount),
      currency: 'USD',
      paid_at: new Date().toISOString(),
    });
    return this.webhookUseCase.handle(Buffer.from(body), { [FAKE_SIGNATURE_HEADER]: gateway.sign(body) });
  }
}
