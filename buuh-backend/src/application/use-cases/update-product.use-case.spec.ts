import { UpdateProductUseCase } from './update-product.use-case';
import { ProductImagesService } from './product-images.service';

// Imágenes (spec 013): almacenamiento en memoria vacío; los casos con
// imágenes se prueban en product-images.service.spec.ts.
const imagesStub = () =>
  new ProductImagesService({
    save: jest.fn(),
    findContent: jest.fn(),
    findOwnership: jest.fn().mockResolvedValue([]),
    assignToProduct: jest.fn(),
    deleteProductImagesExcept: jest.fn(),
  });

describe('UpdateProductUseCase', () => {
  it('delegates the update to the repository with the given slug and partial data', async () => {
    const updated = { id: 'prod-1', slug: 'camiseta-negra', price: 30 };
    const productRepository = { update: jest.fn().mockResolvedValue(updated) };
    const useCase = new UpdateProductUseCase(productRepository as any, imagesStub());

    const result = await useCase.execute('camiseta-negra', { price: 30 } as any);

    expect(productRepository.update).toHaveBeenCalledWith('camiseta-negra', { price: 30 });
    expect(result).toBe(updated);
  });

  it('propagates a not-found error from the repository so the controller can translate it', async () => {
    const productRepository = { update: jest.fn().mockRejectedValue(new Error('Producto no encontrado')) };
    const useCase = new UpdateProductUseCase(productRepository as any, imagesStub());

    await expect(useCase.execute('ghost-slug', {} as any)).rejects.toThrow('Producto no encontrado');
  });
});
