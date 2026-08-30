import { Injectable, ConflictException } from '@nestjs/common';
import { IProductRepository } from '../../domain/repositories/product.repository.interface';
import { CreateProductDto } from '../dtos/create-product.dto';

@Injectable()
export class CreateProductUseCase {
  constructor(private readonly productRepository: IProductRepository) {}

  async execute(dto: CreateProductDto) {
    // 1. Generar Slug (simple)
    const slug = dto.name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');

    // 2. Verificar duplicados
    const existing = await this.productRepository.findBySlug(slug);
    if (existing) {
      throw new ConflictException('Ya existe un producto con ese nombre/slug');
    }

    // 3. Crear
    return this.productRepository.create({
      ...dto,
      slug: slug,
      images_urls: dto.images_urls || [], // Array vacío si no mandan fotos
    });
  }
}