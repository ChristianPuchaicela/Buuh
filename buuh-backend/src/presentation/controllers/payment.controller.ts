import { Controller, Post, Param, UploadedFile, Body, UseInterceptors, ParseFilePipe, MaxFileSizeValidator, FileTypeValidator, UseGuards, BadRequestException, Patch, Request } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../infrastructure/auth/guards/jwt-auth.guard';
import { UploadPaymentEvidenceUseCase } from '../../application/use-cases/upload-payment-evidence.use-case';
import { AdminVerifyPaymentUseCase } from 'src/application/use-cases/admin-verify-payment.use-case';
import { RolesGuard } from 'src/infrastructure/auth/guards/roles.guard';
import { Roles } from 'src/infrastructure/auth/decorators/roles.decorator';
import { UserRole } from 'src/domain/enums/app-enums';

@Controller('payments')
export class PaymentController {
  constructor(
      private readonly uploadUseCase: UploadPaymentEvidenceUseCase,
      private readonly verifyUseCase: AdminVerifyPaymentUseCase // <--- Inyectar nuevo caso
  ) {}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN) // <--- Solo ADMIN puede verificar pagos
@Patch('verify/:paymentId')
async verifyPayment(
    @Param('paymentId') paymentId: string,
    @Body('is_approved') isApproved: boolean,
    @Body('admin_note') adminNote?: string,
  ) {
    return this.verifyUseCase.execute(paymentId, isApproved, adminNote);
  }
@UseGuards(JwtAuthGuard)
@Post('upload-evidence/:orderId')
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