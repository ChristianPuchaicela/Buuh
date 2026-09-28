import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductImage } from '../database/entities/product-image.entity';
import { ImageController } from '../../presentation/controllers/image.controller';
import { UploadProductImageUseCase } from '../../application/use-cases/upload-product-image.use-case';
import { ProductImagesService } from '../../application/use-cases/product-images.service';
import { ImageProcessorService } from '../services/image-processor.service';
import { PostgresImageStorage } from '../image-storage/postgres-image.storage';
import { IMAGE_STORAGE } from '../../application/ports/image-storage.port';
import { AuthModule } from './auth.module';

/**
 * Imágenes de producto (spec 013). Exporta ProductImagesService para que
 * ProductModule asocie/valide las imágenes al crear o editar productos.
 */
@Module({
  imports: [TypeOrmModule.forFeature([ProductImage]), AuthModule],
  controllers: [ImageController],
  providers: [
    ImageProcessorService,
    UploadProductImageUseCase,
    ProductImagesService,
    { provide: IMAGE_STORAGE, useClass: PostgresImageStorage },
  ],
  exports: [ProductImagesService],
})
export class ImageModule {}
