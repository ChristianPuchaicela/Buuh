import { Controller, Post, Param, Body, UseGuards, Patch, Request, Get, Req, Headers, HttpCode, HttpStatus, ParseUUIDPipe, Inject, Optional } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import { Throttle } from '@nestjs/throttler';
import { CreateDeunaPaymentUseCase } from '../../application/use-cases/create-deuna-payment.use-case';
import { GetPaymentStatusUseCase } from '../../application/use-cases/get-payment-status.use-case';
import { HandlePaymentWebhookUseCase } from '../../application/use-cases/handle-payment-webhook.use-case';
import { SimulatePaymentWebhookUseCase } from '../../application/use-cases/simulate-payment-webhook.use-case';
import { SimulatePaymentWebhookDto } from '../../application/dtos/simulate-payment-webhook.dto';
import { PAYMENT_GATEWAY, PaymentGateway } from '../../application/ports/payment-gateway.port';
import { JwtAuthGuard } from '../../infrastructure/auth/guards/jwt-auth.guard';
import { RegisterPaymentReferenceUseCase } from '../../application/use-cases/register-payment-reference.use-case';
import { RegisterPaymentReferenceDto } from '../../application/dtos/register-payment-reference.dto';
import { AdminVerifyPaymentUseCase } from '../../application/use-cases/admin-verify-payment.use-case';
import { MarkPaymentRefundedUseCase } from '../../application/use-cases/mark-payment-refunded.use-case';
import { VerifyPaymentDto } from '../../application/dtos/verify-payment.dto';
import { AdminNoteDto } from '../../application/dtos/admin-note.dto';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { UserRole } from '../../domain/enums/app-enums';

@Controller(['pagos', 'payments'])
export class PaymentController {
  constructor(
      private readonly registerReferenceUseCase: RegisterPaymentReferenceUseCase,
      private readonly verifyUseCase: AdminVerifyPaymentUseCase,
      private readonly markRefundedUseCase: MarkPaymentRefundedUseCase,
      private readonly createDeunaPaymentUseCase: CreateDeunaPaymentUseCase,
      private readonly getPaymentStatusUseCase: GetPaymentStatusUseCase,
      private readonly handlePaymentWebhookUseCase: HandlePaymentWebhookUseCase,
      private readonly simulatePaymentWebhookUseCase: SimulatePaymentWebhookUseCase,
      @Optional() @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway | null,
  ) {}

  // ─── Deuna con confirmación automática (spec 009, Fase 1) ───────────────

  // Público: el frontend decide entre el cobro dinámico y el QR estático (Fase 0).
  @Get(['metodos', 'methods'])
  getMethods() {
    return { deuna_dynamic: !!this.gateway, provider: this.gateway?.provider ?? null };
  }

  // Webhook del proveedor: sin sesión de usuario; lo autentica la FIRMA (ver
  // HandlePaymentWebhookUseCase). Declarado antes de 'deuna/:orderId' para que
  // "webhook" no se interprete como un orderId.
  @Post(['deuna/webhook'])
  @HttpCode(HttpStatus.OK)
  async deunaWebhook(@Req() req: RawBodyRequest<ExpressRequest>, @Headers() headers: Record<string, string>) {
    return this.handlePaymentWebhookUseCase.handle(req.rawBody, headers);
  }

  // Límite propio: crear cobros llama al proveedor (y reutiliza el vigente).
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Post(['deuna/:orderId'])
  async createDeunaPayment(@Request() req, @Param('orderId', ParseUUIDPipe) orderId: string) {
    return this.createDeunaPaymentUseCase.execute(orderId, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get([':paymentId/estado', ':paymentId/status'])
  async getPaymentStatus(@Request() req, @Param('paymentId', ParseUUIDPipe) paymentId: string) {
    return this.getPaymentStatusUseCase.execute(paymentId, req.user);
  }

  // SOLO DESARROLLO con PAYMENT_PROVIDER=fake: responde 404 en cualquier otro caso.
  @UseGuards(JwtAuthGuard)
  @Post(['dev/simular-webhook/:paymentId', 'dev/simulate-webhook/:paymentId'])
  @HttpCode(HttpStatus.OK)
  async simulateWebhook(
    @Request() req,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Body() dto: SimulatePaymentWebhookDto,
  ) {
    return this.simulatePaymentWebhookUseCase.execute(paymentId, req.user, dto);
  }

  // ─── Transferencia / comprobante manual ────────────────────────────────

  // Aprobar (aparta la prenda) o rechazar (cancela el pedido, motivo
  // obligatorio) un pago manual. Spec 014.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch(['verificar/:paymentId', 'verify/:paymentId'])
  async verifyPayment(@Param('paymentId', ParseUUIDPipe) paymentId: string, @Body() dto: VerifyPaymentDto) {
    return this.verifyUseCase.execute(paymentId, dto.is_approved, dto.admin_note);
  }

  // El admin devolvió el dinero de un pago que no se pudo cumplir. Spec 014.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch([':paymentId/reembolsado', ':paymentId/refunded'])
  async markRefunded(@Param('paymentId', ParseUUIDPipe) paymentId: string, @Body() dto: AdminNoteDto) {
    return this.markRefundedUseCase.execute(paymentId, dto.note);
  }

  // Registra el número de comprobante de un pago manual. La captura se envía
  // por WhatsApp: este endpoint ya NO recibe archivos (spec 009, 2026-09-27).
  // No aparta la prenda: eso pasa cuando el admin aprueba (spec 014).
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Post(['subir-comprobante/:orderId', 'upload-evidence/:orderId'])
  async registerPaymentReference(
    @Request() req,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: RegisterPaymentReferenceDto,
  ) {
    return this.registerReferenceUseCase.execute(orderId, req.user.id, dto.transaction_code);
  }
}
