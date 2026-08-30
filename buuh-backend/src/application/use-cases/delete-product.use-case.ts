import { Injectable } from '@nestjs/common';
import { IProductRepository } from 'src/domain/repositories/product.repository.interface';

@Injectable()
export class DeleteProductUseCase {
  constructor(private readonly productRepository: IProductRepository) {}

  async execute(slug: string): Promise<void> {
    return this.productRepository.delete(slug);
  }
}
