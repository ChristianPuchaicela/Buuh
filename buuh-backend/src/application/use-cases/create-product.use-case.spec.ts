import { CreateProductUseCase } from './create-product.use-case';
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
import { ConflictException } from '@nestjs/common';
import { ProductGender } from '../../domain/enums/app-enums';

describe('CreateProductUseCase', () => {
  let useCase: CreateProductUseCase;
  let productRepository: { findBySlug: jest.Mock; create: jest.Mock };

  const dto = {
    name: 'Camiseta Negra Oversize',
    price: 25.5,
    size: 'M',
    brand: 'Adidas',
    stock: 10,
    gender: ProductGender.UNISEX,
  };

  beforeEach(() => {
    productRepository = { findBySlug: jest.fn(), create: jest.fn() };
    useCase = new CreateProductUseCase(productRepository as any, imagesStub());
  });

  it('derives a URL-safe slug from the product name', async () => {
    productRepository.findBySlug.mockResolvedValue(null);
    productRepository.create.mockResolvedValue({ id: 'prod-1', ...dto, slug: 'camiseta-negra-oversize' });

    await useCase.execute(dto as any);

    expect(productRepository.findBySlug).toHaveBeenCalledWith('camiseta-negra-oversize');
    expect(productRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'camiseta-negra-oversize', images_urls: [] }),
    );
  });

  it('rejects when a product with the same slug already exists', async () => {
    productRepository.findBySlug.mockResolvedValue({ id: 'existing' });

    await expect(useCase.execute(dto as any)).rejects.toThrow(ConflictException);
    expect(productRepository.create).not.toHaveBeenCalled();
  });

  it('defaults images_urls to an empty array when none are provided', async () => {
    productRepository.findBySlug.mockResolvedValue(null);
    productRepository.create.mockResolvedValue({ id: 'prod-1' });

    await useCase.execute({ ...dto, images_urls: undefined } as any);

    expect(productRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ images_urls: [] }),
    );
  });
});
