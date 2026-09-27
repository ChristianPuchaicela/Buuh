import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource, MoreThan } from 'typeorm';
import { PAYMENT_GATEWAY, PaymentGateway } from '../ports/payment-gateway.port';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../domain/enums/app-enums';

export interface DeunaChargeResponse {
  payment_id: string;
  status: PaymentStatus;
  amount: string;
  currency: 'USD';
  qr_image: string | null;
  deeplink: string | null;
  expires_at: string | null;
  provider: string;
  /** true si se devolvió un cobro vigente en vez de crear otro. */
  reused: boolean;
}

/**
 * Genera (o reutiliza) un cobro Deuna para una orden (spec 009):
 * - solo el dueño de la orden (anti-IDOR, como upload-payment-evidence);
 * - solo órdenes PENDING_PAYMENT;
 * - el monto SIEMPRE sale de la orden en base de datos, nunca del cliente;
 * - si ya hay un cobro Deuna vigente, se devuelve ese mismo.
 */
@Injectable()
export class CreateDeunaPaymentUseCase {
  private readonly logger = new Logger(CreateDeunaPaymentUseCase.name);

  constructor(
    private readonly dataSource: DataSource,
    @Optional() @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway | null,
  ) {}

  async execute(orderId: string, userId: string): Promise<DeunaChargeResponse> {
    if (!this.gateway) throw new ServiceUnavailableException('El pago con Deuna no está disponible');

    const manager = this.dataSource.manager;
    const order = await manager.findOne(Order, { where: { id: orderId }, relations: ['user'] });
    if (!order) throw new NotFoundException('Orden no encontrada');
    if (order.user?.id !== userId) throw new ForbiddenException('No tienes permisos sobre este pedido');
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw new ConflictException('Esta orden no está pendiente de pago');
    }

    const current = await manager.findOne(Payment, {
      where: {
        order: { id: orderId },
        method: PaymentMethod.DEUNA,
        provider: this.gateway.provider,
        status: PaymentStatus.PENDING,
        expires_at: MoreThan(new Date()),
      },
      // qr_payload y deeplink son select: false; se piden explícitamente.
      // created_at tiene que estar en el select porque se ordena por él
      // (TypeORM falla con "distinctAlias..." si no, al haber join con order).
      select: ['id', 'amount', 'status', 'provider', 'external_reference', 'expires_at', 'created_at', 'qr_payload', 'deeplink'],
      order: { created_at: 'DESC' },
    });
    if (current) return this.toResponse(current, true);

    const amount = Number(order.total_amount);
    let charge;
    try {
      charge = await this.gateway.createCharge({
        orderId,
        amount,
        currency: 'USD',
        description: `Buuh orden #${orderId.slice(0, 8).toUpperCase()}`,
      });
    } catch (error) {
      this.logger.error(`Error del proveedor ${this.gateway.provider} al crear cobro para ${orderId}`, error as Error);
      throw new BadGatewayException('Deuna no está disponible en este momento, intenta en unos minutos');
    }

    const payment = manager.create(Payment, {
      order: { id: orderId } as Order,
      method: PaymentMethod.DEUNA,
      amount,
      status: PaymentStatus.PENDING,
      provider: this.gateway.provider,
      external_reference: charge.providerReference,
      expires_at: charge.expiresAt,
      qr_payload: charge.qrImage,
      deeplink: charge.deeplink,
    });
    const saved = await manager.save(Payment, payment);
    this.logger.log(`Cobro Deuna ${charge.providerReference} creado para la orden ${orderId}`);

    return this.toResponse(saved, false);
  }

  private toResponse(payment: Payment, reused: boolean): DeunaChargeResponse {
    return {
      payment_id: payment.id,
      status: payment.status,
      amount: Number(payment.amount).toFixed(2),
      currency: 'USD',
      qr_image: payment.qr_payload,
      deeplink: payment.deeplink,
      expires_at: payment.expires_at ? new Date(payment.expires_at).toISOString() : null,
      provider: payment.provider ?? this.gateway!.provider,
      reused,
    };
  }
}
