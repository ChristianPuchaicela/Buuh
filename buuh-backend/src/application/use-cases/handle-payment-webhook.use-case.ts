import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import {
  InvalidWebhookPayloadError,
  InvalidWebhookSignatureError,
  PAYMENT_GATEWAY,
  PaymentGateway,
  ProviderPaymentEvent,
} from '../ports/payment-gateway.port';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { PaymentEvent } from '../../infrastructure/database/entities/payment-event.entity';
import { OrderStatus, PaymentEventType, PaymentStatus } from '../../domain/enums/app-enums';
import { PAYABLE_ORDER_STATUSES } from '../../domain/order-state-machine';
import { OrderTransitionService } from '../services/order-transition.service';

export interface WebhookResult {
  result: PaymentEventType;
}

const toCents = (value: number | string) => Math.round(Number(value) * 100);

/**
 * Procesa notificaciones del proveedor de pagos (spec 009):
 * - verifica la firma (sin firma válida no se toca nada);
 * - es idempotente: la misma notificación dos veces produce un solo cambio;
 * - solo marca la orden PAID si el monto y la moneda coinciden;
 * - registra cada notificación en payment_events, incluidas las anomalías.
 *
 * Las transiciones usan UPDATE condicionales (WHERE status IN ...), así dos
 * webhooks simultáneos no pueden aprobar dos veces el mismo pago.
 *
 * Spec 014: confirmar el cobro aparta la prenda (OrderTransitionService). Si
 * ya no hay stock, o la orden ya estaba cancelada o pagada por otro medio, el
 * dinero entró igual y el pago queda REFUND_PENDING para devolverlo.
 */
@Injectable()
export class HandlePaymentWebhookUseCase {
  private readonly logger = new Logger(HandlePaymentWebhookUseCase.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly transitions: OrderTransitionService,
    @Optional() @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway | null,
  ) {}

  async handle(rawBody: Buffer | undefined, headers: Record<string, string | string[] | undefined>): Promise<WebhookResult> {
    if (!this.gateway) throw new ServiceUnavailableException('Pagos con Deuna no disponibles');
    if (!rawBody || rawBody.length === 0) throw new BadRequestException('Webhook sin cuerpo');

    let event: ProviderPaymentEvent;
    try {
      event = this.gateway.parseWebhook(rawBody, headers);
    } catch (error) {
      if (error instanceof InvalidWebhookSignatureError) {
        await this.recordEvent(this.dataSource.manager, null, null, PaymentEventType.INVALID_SIGNATURE, null);
        this.logger.warn(`Webhook con firma inválida rechazado (proveedor ${this.gateway.provider})`);
        throw new UnauthorizedException('Firma inválida');
      }
      if (error instanceof InvalidWebhookPayloadError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    return this.applyEvent(event);
  }

  /** Aplica un evento ya verificado (webhook, conciliación o simulación). */
  async applyEvent(event: ProviderPaymentEvent): Promise<WebhookResult> {
    const provider = this.gateway!.provider;
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    const manager = queryRunner.manager;

    try {
      const result = await this.applyInTransaction(manager, provider, event);
      await queryRunner.commitTransaction();
      this.logger.log(`Webhook ${provider} ${event.providerReference}: ${result}`);
      return { result };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async applyInTransaction(manager: EntityManager, provider: string, event: ProviderPaymentEvent): Promise<PaymentEventType> {
    const payment = await manager.findOne(Payment, {
      where: { provider, external_reference: event.providerReference },
      relations: ['order'],
    });

    const record = (type: PaymentEventType) =>
      this.recordEvent(manager, payment ?? null, event.providerReference, type, event.sanitizedPayload).then(() => type);

    if (!payment) return record(PaymentEventType.UNKNOWN_REFERENCE);

    // Pago fallido o expirado según el proveedor.
    if (event.status !== 'APPROVED') {
      const newStatus = event.status === 'FAILED' ? PaymentStatus.FAILED : PaymentStatus.EXPIRED;
      await manager.update(Payment, { id: payment.id, status: PaymentStatus.PENDING }, { status: newStatus });
      return record(PaymentEventType.NOT_APPROVED);
    }

    if (payment.status === PaymentStatus.APPROVED) return record(PaymentEventType.DUPLICATE);

    if (event.currency !== 'USD' || toCents(event.amount) !== toCents(payment.amount)) {
      this.logger.warn(
        `Monto/moneda no coinciden para ${event.providerReference}: esperado ${payment.amount} USD, recibido ${event.amount} ${event.currency}`,
      );
      return record(PaymentEventType.AMOUNT_MISMATCH);
    }

    // Aprobar el pago. Incluye EXPIRED/FAILED: si el proveedor confirma el cobro,
    // el dinero se recibió aunque en Buuh ya hubiera vencido.
    const approved = await manager.update(
      Payment,
      { id: payment.id, status: In([PaymentStatus.PENDING, PaymentStatus.EXPIRED, PaymentStatus.FAILED]) },
      { status: PaymentStatus.APPROVED, paid_at: event.paidAt ?? new Date() },
    );
    if (!approved.affected) return record(PaymentEventType.DUPLICATE); // otro webhook ganó la carrera

    const result = await this.transitions.confirmPayment(manager, payment.order.id, PAYABLE_ORDER_STATUSES);
    if (result === 'PAID') return record(PaymentEventType.CONFIRMED);

    // El dinero entró pero el pedido no se puede cumplir: se devuelve.
    await manager.update(Payment, { id: payment.id }, { status: PaymentStatus.REFUND_PENDING });
    if (result === 'OUT_OF_STOCK') return record(PaymentEventType.PAID_WITHOUT_STOCK);

    const order = await manager.findOne(Order, { where: { id: payment.order.id } });
    return record(
      order?.status === OrderStatus.CANCELLED
        ? PaymentEventType.PAID_ON_CANCELLED_ORDER
        : PaymentEventType.ORDER_ALREADY_PAID,
    );
  }

  private async recordEvent(
    manager: EntityManager,
    payment: Payment | null,
    providerReference: string | null,
    type: PaymentEventType,
    payload: Record<string, unknown> | null,
  ): Promise<void> {
    const event = manager.create(PaymentEvent, {
      payment,
      provider: this.gateway!.provider,
      provider_reference: providerReference,
      type,
      payload_sanitized: payload,
    });
    await manager.save(PaymentEvent, event);
  }
}
