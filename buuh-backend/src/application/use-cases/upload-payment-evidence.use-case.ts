import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { S3Service } from '../../infrastructure/services/s3.service';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { PaymentEvidence } from '../../infrastructure/database/entities/payment-evidence.entity';
import { OrderStatus, PaymentMethod } from '../../domain/enums/app-enums';

// Firmas binarias ("magic bytes") de los formatos de imagen que aceptamos.
// El campo `mimetype` de Multer viene del header declarado por el cliente y
// puede falsificarse; esto valida el contenido real del archivo.
const IMAGE_SIGNATURES: { format: string; check: (b: Buffer) => boolean }[] = [
  { format: 'jpeg', check: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { format: 'png', check: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { format: 'gif', check: (b) => b.length > 6 && (b.subarray(0, 6).toString('ascii') === 'GIF87a' || b.subarray(0, 6).toString('ascii') === 'GIF89a') },
  { format: 'webp', check: (b) => b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
];

function isRealImage(buffer: Buffer): boolean {
  return IMAGE_SIGNATURES.some(({ check }) => check(buffer));
}

@Injectable()
export class UploadPaymentEvidenceUseCase {
  constructor(
    private readonly dataSource: DataSource,
    private readonly s3Service: S3Service,
  ) {}

  async execute(orderId: string, userId: string, file: Express.Multer.File | undefined, transactionCode: string) {
    if (file && !isRealImage(file.buffer)) {
      throw new BadRequestException('El archivo no es una imagen válida (jpeg, png, gif o webp)');
    }

    if (!file && (!transactionCode || !transactionCode.trim())) {
      throw new BadRequestException('Debes ingresar el número de comprobante o referencia de pago');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Buscar la Orden (con el dueño, para verificar pertenencia)
      const order = await queryRunner.manager.findOne(Order, {
        where: { id: orderId },
        relations: ['user'],
      });
      if (!order) throw new NotFoundException('Orden no encontrada');

      // 🔒 Solo el dueño del pedido puede subir su comprobante de pago
      if (order.user?.id !== userId) {
        throw new ForbiddenException('No tienes permisos sobre este pedido');
      }

      // Solo permitimos subir evidencia si está pendiente o esperando
      if (order.status !== OrderStatus.PENDING_PAYMENT && order.status !== OrderStatus.WAITING_PROOF) {
         throw new BadRequestException('Esta orden no está pendiente de pago');
      }

      // 2. Subir Archivo a S3/local si hay archivo
      let s3Key = 'whatsapp-comprobante';
      if (file) {
        try {
          s3Key = await this.s3Service.uploadFile(file);
        } catch {
          s3Key = 'whatsapp-comprobante';
        }
      }

      // 3. Crear Registro de Pago (Payment)
      const payment = new Payment();
      payment.order = order;
      payment.method = PaymentMethod.BANK_TRANSFER;
      payment.amount = order.total_amount;
      payment.external_reference = transactionCode?.trim() || 'WhatsApp';
      
      const savedPayment = await queryRunner.manager.save(Payment, payment);

      // 4. Crear Evidencia (PaymentEvidence) vinculada al Pago
      const evidence = new PaymentEvidence();
      evidence.payment = savedPayment;
      evidence.s3_key = s3Key;
      evidence.s3_bucket = process.env.AWS_BUCKET_NAME || 'buuh-storage';
      evidence.user_note = file ? 'Subido desde web' : 'Enviado por WhatsApp';
      
      await queryRunner.manager.save(PaymentEvidence, evidence);

      // 5. Actualizar Estado de la Orden (Diagrama de Estados)
      order.status = OrderStatus.VERIFYING_PAYMENT;
      await queryRunner.manager.save(Order, order);

      await queryRunner.commitTransaction();

      return { message: 'Comprobante registrado. Esperando validación del admin.', s3_key: s3Key };

    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}