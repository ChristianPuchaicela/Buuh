import { NotFoundException } from '@nestjs/common';
import { DeleteProductUseCase } from './delete-product.use-case';
import { Product } from '../../infrastructure/database/entities/product.entity';

describe('DeleteProductUseCase (spec 016)', () => {
  const setup = (product: unknown, orderCount: number) => {
    const productRepository = { delete: jest.fn().mockResolvedValue(undefined) };
    const manager = { findOne: jest.fn().mockResolvedValue(product), count: jest.fn().mockResolvedValue(orderCount), update: jest.fn() };
    return { productRepository, manager, useCase: new DeleteProductUseCase(productRepository as any, { manager } as any) };
  };

  it('deletes a product without orders', async () => {
    const { useCase, productRepository, manager } = setup({ id: 'p1', slug: 'camiseta' }, 0);
    await expect(useCase.execute('camiseta')).resolves.toEqual({ deactivated: false });
    expect(productRepository.delete).toHaveBeenCalledWith('camiseta');
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('deactivates (does not delete) a product that has orders, keeping the history', async () => {
    const { useCase, productRepository, manager } = setup({ id: 'p1', slug: 'vendida' }, 3);
    await expect(useCase.execute('vendida')).resolves.toEqual({ deactivated: true });
    expect(manager.update).toHaveBeenCalledWith(Product, { id: 'p1' }, { is_active: false });
    expect(productRepository.delete).not.toHaveBeenCalled();
  });

  it('404 for an unknown slug', async () => {
    const { useCase } = setup(null, 0);
    await expect(useCase.execute('ghost')).rejects.toThrow(NotFoundException);
  });
});
