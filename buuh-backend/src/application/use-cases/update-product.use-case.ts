import { Injectable } from '@nestjs/common';
import { UpdateProductDto } from '../dtos/update-product.dto';
import { IProductRepository } from 'src/domain/repositories/product.repository.interface';
import { Product } from 'src/infrastructure/database/entities/product.entity';
import { ProductImagesService } from './product-images.service';

@Injectable()
export class UpdateProductUseCase {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly productImages: ProductImagesService,
  ) {}

  async execute(slug: string, dto: UpdateProductDto): Promise<Product> {
    // Sin cambios de imágenes: comportamiento de siempre.
    if (dto.images_urls === undefined) {
      return this.productRepository.update(slug, dto);
    }

    // Con imágenes (spec 013): validar contra el producto, actualizar y dejarlo
    // con exactamente esas imágenes (las propias que salieron se borran).
    const current = await this.productRepository.findBySlug(slug);
    if (!current) throw new Error('Producto no encontrado');

    const imageIds = this.productImages.extractIds(dto.images_urls);
    await this.productImages.assertUsable(imageIds, current.id);

    const updated = await this.productRepository.update(slug, dto);
    await this.productImages.sync(updated.id, imageIds);
    return updated;
  }
}
