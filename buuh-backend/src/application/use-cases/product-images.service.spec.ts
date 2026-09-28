import { BadRequestException } from '@nestjs/common';
import { ProductImagesService } from './product-images.service';

describe('ProductImagesService', () => {
  const A = '11111111-1111-4111-8111-111111111111';
  const B = '22222222-2222-4222-8222-222222222222';
  let storage: {
    save: jest.Mock;
    findContent: jest.Mock;
    findOwnership: jest.Mock;
    assignToProduct: jest.Mock;
    deleteProductImagesExcept: jest.Mock;
  };
  let service: ProductImagesService;

  beforeEach(() => {
    storage = {
      save: jest.fn(),
      findContent: jest.fn(),
      findOwnership: jest.fn().mockResolvedValue([]),
      assignToProduct: jest.fn(),
      deleteProductImagesExcept: jest.fn(),
    };
    service = new ProductImagesService(storage);
  });

  describe('extractIds', () => {
    it('extracts ids from /imagenes and /images paths, deduplicated', () => {
      expect(service.extractIds([`/imagenes/${A}`, `/images/${B}`, `/imagenes/${A}`])).toEqual([A, B]);
    });

    it('keeps existing external URLs without treating them as uploads (D1)', () => {
      expect(service.extractIds(['https://cdn.example.com/foto.jpg', `/imagenes/${A}`])).toEqual([A]);
    });

    it('rejects anything else (javascript:, relative paths, other API routes)', () => {
      for (const bad of ['javascript:alert(1)', 'foto.jpg', '/pedidos/123', `/imagenes/${A}/../x`]) {
        expect(() => service.extractIds([bad])).toThrow(BadRequestException);
      }
    });

    it('treats a missing list as no images', () => {
      expect(service.extractIds(undefined)).toEqual([]);
    });
  });

  describe('assertUsable', () => {
    it('accepts images without owner or owned by the same product', async () => {
      storage.findOwnership.mockResolvedValue([
        { id: A, productId: null },
        { id: B, productId: 'prod-1' },
      ]);
      await expect(service.assertUsable([A, B], 'prod-1')).resolves.toBeUndefined();
    });

    it('rejects an image that does not exist', async () => {
      storage.findOwnership.mockResolvedValue([{ id: A, productId: null }]);
      await expect(service.assertUsable([A, B], null)).rejects.toThrow(/no existe/);
    });

    it('rejects an image that belongs to another product', async () => {
      storage.findOwnership.mockResolvedValue([{ id: A, productId: 'otro-producto' }]);
      await expect(service.assertUsable([A], 'prod-1')).rejects.toThrow(/otro producto/);
      await expect(service.assertUsable([A], null)).rejects.toThrow(/otro producto/);
    });
  });

  it('sync assigns the kept images and deletes the rest of the product images', async () => {
    await service.sync('prod-1', [A]);
    expect(storage.assignToProduct).toHaveBeenCalledWith([A], 'prod-1');
    expect(storage.deleteProductImagesExcept).toHaveBeenCalledWith('prod-1', [A]);
  });
});
