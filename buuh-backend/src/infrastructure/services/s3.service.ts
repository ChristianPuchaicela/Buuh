import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class S3Service {
  private readonly logger = new Logger(S3Service.name);
  private client: S3Client | null = null;
  private bucketName: string;
  private isDummy: boolean;

  constructor(private readonly configService: ConfigService) {
    this.bucketName = this.configService.get<string>('AWS_BUCKET_NAME') || 'buuh-dev-bucket';
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('AWS_SECRET_ACCESS_KEY');
    this.isDummy = !accessKeyId || accessKeyId === 'dummy' || !secretAccessKey || secretAccessKey === 'dummy';

    if (!this.isDummy && accessKeyId && secretAccessKey) {
      this.client = new S3Client({
        region: this.configService.get<string>('AWS_REGION') || 'us-east-1',
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
    }
  }

  async uploadFile(file: Express.Multer.File): Promise<string> {
    const fileExtension = file.originalname?.split('.').pop() || 'jpg';
    const key = `${uuidv4()}.${fileExtension}`;

    // Si estamos en entorno de desarrollo local sin credenciales reales de AWS S3,
    // guardamos el comprobante en disco local para que el flujo de compra y verificación funcione.
    if (this.isDummy || !this.client) {
      try {
        const uploadDir = path.join(process.cwd(), 'uploads');
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        const filePath = path.join(uploadDir, key);
        fs.writeFileSync(filePath, file.buffer);
        this.logger.log(`[Dev Mode] Evidencia de pago guardada localmente: ${filePath}`);
        return `local-dev/${key}`;
      } catch (err) {
        this.logger.error('Error guardando evidencia localmente:', err);
        throw new InternalServerErrorException('No se pudo guardar la evidencia de pago');
      }
    }

    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        }),
      );
      return key;
    } catch (error) {
      this.logger.error('Error subiendo a S3:', error);
      throw new InternalServerErrorException('No se pudo subir la evidencia de pago');
    }
  }
}