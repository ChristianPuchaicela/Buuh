import { DeleteProductUseCase } from './delete-product.use-case';

describe('DeleteProductUseCase', () => {
  it('delegates deletion to the repository by slug', async () => {
    const productRepository = { delete: jest.fn().mockResolvedValue(undefined) };
    const useCase = new DeleteProductUseCase(productRepository as any);

    await useCase.execute('camiseta-negra');

    expect(productRepository.delete).toHaveBeenCalledWith('camiseta-negra');
  });

  it('propagates a not-found error from the repository so the controller can translate it', async () => {
    const productRepository = { delete: jest.fn().mockRejectedValue(new Error('Producto no encontrado')) };
    const useCase = new DeleteProductUseCase(productRepository as any);

    await expect(useCase.execute('ghost-slug')).rejects.toThrow('Producto no encontrado');
  });
});
