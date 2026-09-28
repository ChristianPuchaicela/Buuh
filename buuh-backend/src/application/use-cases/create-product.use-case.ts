import { Injectable, ConflictException } from '@nestjs/common';
import { IProductRepository } from '../../domain/repositories/product.repository.interface';
import { CreateProductDto } from '../dtos/create-product.dto';
import { ProductImagesService } from './product-images.service';

@Injectable()
export class CreateProductUseCase {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly productImages: ProductImagesService,
  ) {}

  async execute(dto: CreateProductDto) {
    // 1. Generar Slug (simple)
    const slug = dto.name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');

    // 2. Verificar duplicados
    const existing = await this.productRepository.findBySlug(slug);
    if (existing) {
      throw new ConflictException('Ya existe un producto con ese nombre/slug');
    }

    // 3. Validar las imágenes subidas ANTES de crear (spec 013): que existan y
    //    que no pertenezcan a otro producto.
    const imageIds = this.productImages.extractIds(dto.images_urls);
    await this.productImages.assertUsable(imageIds, null);

    // 4. Crear y asociar las imágenes al producto nuevo
    const product = await this.productRepository.create({
      ...dto,
      slug: slug,
      images_urls: dto.images_urls || [], // Array vacío si no mandan fotos
    });
    await this.productImages.sync(product.id, imageIds);
    return product;
  }
}
