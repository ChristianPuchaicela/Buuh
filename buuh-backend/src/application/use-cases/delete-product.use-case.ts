import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { IProductRepository } from 'src/domain/repositories/product.repository.interface';
import { Product } from '../../infrastructure/database/entities/product.entity';
import { OrderItem } from '../../infrastructure/database/entities/order-item.entity';

export interface DeleteProductResult {
  deactivated: boolean;
}

/**
 * Borra un producto (spec 016, H10). Si ya tiene pedidos, no se puede borrar
 * sin perder el historial (y Postgres lo impide): se DESACTIVA, desaparece de
 * la tienda y los pedidos, pagos y reembolsos existentes quedan intactos.
 */
@Injectable()
export class DeleteProductUseCase {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly dataSource: DataSource,
  ) {}

  async execute(slug: string): Promise<DeleteProductResult> {
    const product = await this.dataSource.manager.findOne(Product, { where: { slug }, select: ['id', 'slug'] });
    if (!product) throw new NotFoundException('Producto no encontrado');

    const orders = await this.dataSource.manager.count(OrderItem, { where: { product: { id: product.id } } });
    if (orders > 0) {
      await this.dataSource.manager.update(Product, { id: product.id }, { is_active: false });
      return { deactivated: true };
    }

    await this.productRepository.delete(slug);
    return { deactivated: false };
  }
}
