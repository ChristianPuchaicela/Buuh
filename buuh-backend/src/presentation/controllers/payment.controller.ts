import { Controller, Post, Param, UploadedFile, Body, UseInterceptors, ParseFilePipe, MaxFileSizeValidator, FileTypeValidator, UseGuards, BadRequestException, Patch, Request, Get, Req, Headers, HttpCode, HttpStatus, ParseUUIDPipe, Inject, Optional } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import { Throttle } from '@nestjs/throttler';
import { CreateDeunaPaymentUseCase } from '../../application/use-cases/create-deuna-payment.use-case';
import { GetPaymentStatusUseCase } from '../../application/use-cases/get-payment-status.use-case';
import { HandlePaymentWebhookUseCase } from '../../application/use-cases/handle-payment-webhook.use-case';
import { SimulatePaymentWebhookUseCase } from '../../application/use-cases/simulate-payment-webhook.use-case';
import { SimulatePaymentWebhookDto } from '../../application/dtos/simulate-payment-webhook.dto';
import { PAYMENT_GATEWAY, PaymentGateway } from '../../application/ports/payment-gateway.port';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../infrastructure/auth/guards/jwt-auth.guard';
import { UploadPaymentEvidenceUseCase } from '../../application/use-cases/upload-payment-evidence.use-case';
import { AdminVerifyPaymentUseCase } from 'src/application/use-cases/admin-verify-payment.use-case';
import { RolesGuard } from 'src/infrastructure/auth/guards/roles.guard';
import { Roles } from 'src/infrastructure/auth/decorators/roles.decorator';
import { UserRole } from 'src/domain/enums/app-enums';

@Controller(['pagos', 'payments'])
export class PaymentController {
  constructor(
      private readonly uploadUseCase: UploadPaymentEvidenceUseCase,
      private readonly verifyUseCase: AdminVerifyPaymentUseCase, // <--- Inyectar nuevo caso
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

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN) // <--- Solo ADMIN puede verificar pagos
@Patch(['verificar/:paymentId', 'verify/:paymentId'])
async verifyPayment(
    @Param('paymentId') paymentId: string,
    @Body('is_approved') isApproved: boolean,
    @Body('admin_note') adminNote?: string,
  ) {
    return this.verifyUseCase.execute(paymentId, isApproved, adminNote);
  }
@UseGuards(JwtAuthGuard)
@Post(['subir-comprobante/:orderId', 'upload-evidence/:orderId'])
@UseInterceptors(
  FileInterceptor('file', {
    fileFilter: (req, file, cb) => {
      if (!file) return cb(null, true);
      if (!file.mimetype.startsWith('image/')) {
        return cb(
          new BadRequestException('Only image files are allowed'),
          false,
        );
      }
      cb(null, true);
    },
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB
    },
  }),
)
async uploadEvidence(
  @Request() req,
  @Param('orderId') orderId: string,
  @UploadedFile() file: Express.Multer.File | undefined,
  @Body('transaction_code') transactionCode?: string,
) {
  return this.uploadUseCase.execute(orderId, req.user.id, file, transactionCode || '');
}


}