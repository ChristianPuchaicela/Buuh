import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { IMAGE_STORAGE } from '../ports/image-storage.port';
import type { ImageStorage } from '../ports/image-storage.port';
import { ImageProcessorService } from '../../infrastructure/services/image-processor.service';

export interface UploadedImageResponse {
  id: string;
  url: string;
  width: number;
  height: number;
  size_bytes: number;
  mime: string;
}

/** Ruta pública con la que se referencia una imagen subida (spec 013). */
export const imagePath = (id: string) => `/imagenes/${id}`;

/**
 * Sube una foto de producto (solo admin; el guard está en el controlador):
 * la procesa (valida, normaliza, re-codifica) y la guarda sin producto; queda
 * asociada cuando se guarda el producto que la usa.
 */
@Injectable()
export class UploadProductImageUseCase {
  private readonly logger = new Logger(UploadProductImageUseCase.name);

  constructor(
    private readonly processor: ImageProcessorService,
    @Inject(IMAGE_STORAGE) private readonly storage: ImageStorage,
  ) {}

  async execute(file: Express.Multer.File | undefined, userId: string): Promise<UploadedImageResponse> {
    if (!file?.buffer?.length) throw new BadRequestException('No se recibió ningún archivo');

    const image = await this.processor.process(file.buffer);
    const { id } = await this.storage.save({ ...image, uploadedById: userId });

    this.logger.log(
      `Imagen ${id} subida por ${userId}: ${file.size} B → ${image.sizeBytes} B (${image.width}×${image.height} WebP)`,
    );

    return {
      id,
      url: imagePath(id),
      width: image.width,
      height: image.height,
      size_bytes: image.sizeBytes,
      mime: image.mime,
    };
  }
}
