import { ForbiddenException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PAYMENT_GATEWAY, PaymentGateway } from '../ports/payment-gateway.port';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { OrderStatus, PaymentStatus, UserRole } from '../../domain/enums/app-enums';
import { HandlePaymentWebhookUseCase } from './handle-payment-webhook.use-case';

// Conciliación (spec 009): si el webhook no llega, se consulta al proveedor
// cuando el cobro lleva más de 60 s pendiente, como máximo cada 15 s por pago.
const RECONCILE_AFTER_MS = 60_000;
const RECONCILE_EVERY_MS = 15_000;

export interface PaymentStatusResponse {
  payment_id: string;
  status: PaymentStatus;
  order_status: OrderStatus;
  expires_at: string | null;
}

@Injectable()
export class GetPaymentStatusUseCase {
  private readonly logger = new Logger(GetPaymentStatusUseCase.name);
  // Última consulta al proveedor por pago (memoria del proceso: suficiente con
  // una sola instancia; con varias, a lo sumo hay consultas de más, no de menos).
  private readonly lastReconcile = new Map<string, number>();

  constructor(
    private readonly dataSource: DataSource,
    private readonly webhookUseCase: HandlePaymentWebhookUseCase,
    @Optional() @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway | null,
  ) {}

  async execute(paymentId: string, user: { id: string; role: string }): Promise<PaymentStatusResponse> {
    let payment = await this.load(paymentId);
    if (!payment) throw new NotFoundException('Pago no encontrado');

    const isOwner = payment.order?.user?.id === user.id;
    if (!isOwner && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('No tienes permisos sobre este pago');
    }

    if (payment.status === PaymentStatus.PENDING && (await this.reconcile(payment))) {
      payment = (await this.load(paymentId))!;
    }

    // Vencido en Buuh: se marca EXPIRED (si el proveedor confirma después, el
    // webhook lo aprueba igual; ver HandlePaymentWebhookUseCase).
    if (payment.status === PaymentStatus.PENDING && payment.expires_at && new Date(payment.expires_at) < new Date()) {
      await this.dataSource.manager.update(
        Payment,
        { id: payment.id, status: PaymentStatus.PENDING },
        { status: PaymentStatus.EXPIRED },
      );
      payment.status = PaymentStatus.EXPIRED;
    }

    return {
      payment_id: payment.id,
      status: payment.status,
      order_status: payment.order.status,
      expires_at: payment.expires_at ? new Date(payment.expires_at).toISOString() : null,
    };
  }

  private load(paymentId: string) {
    return this.dataSource.manager.findOne(Payment, {
      where: { id: paymentId },
      relations: ['order', 'order.user'],
    });
  }

  /** true si la consulta al proveedor cambió algo. */
  private async reconcile(payment: Payment): Promise<boolean> {
    if (!this.gateway || payment.provider !== this.gateway.provider || !payment.external_reference) return false;
    const now = Date.now();
    if (now - new Date(payment.created_at).getTime() < RECONCILE_AFTER_MS) return false;
    if (now - (this.lastReconcile.get(payment.id) ?? 0) < RECONCILE_EVERY_MS) return false;
    this.lastReconcile.set(payment.id, now);

    try {
      const event = await this.gateway.getChargeStatus(payment.external_reference);
      if (!event) return false;
      await this.webhookUseCase.applyEvent(event);
      return true;
    } catch (error) {
      this.logger.warn(`No se pudo conciliar el pago ${payment.id}: ${(error as Error).message}`);
      return false;
    }
  }
}
