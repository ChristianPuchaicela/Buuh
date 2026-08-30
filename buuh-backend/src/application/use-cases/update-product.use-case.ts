import { Injectable } from '@nestjs/common';
import { UpdateProductDto } from '../dtos/update-product.dto';
import { IProductRepository } from 'src/domain/repositories/product.repository.interface';
import { Product } from 'src/infrastructure/database/entities/product.entity';

@Injectable()
export class UpdateProductUseCase {
  constructor(private readonly productRepository: IProductRepository) {}

  async execute(slug: string, dto: UpdateProductDto): Promise<Product> {
    return this.productRepository.update(slug, dto);
  }
}
