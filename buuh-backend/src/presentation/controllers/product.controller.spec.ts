import { NotFoundException } from '@nestjs/common';
import { ProductController } from './product.controller';

describe('ProductController (lectura pública, spec 015)', () => {
  const repo = { findBySlug: jest.fn(), findAll: jest.fn(), findAllPaginated: jest.fn() };
  const controller = new ProductController({} as any, {} as any, {} as any, repo as any);

  it('returns an active product', async () => {
    repo.findBySlug.mockResolvedValue({ slug: 'chaqueta', is_active: true });
    await expect(controller.findOne('chaqueta')).resolves.toMatchObject({ slug: 'chaqueta' });
  });

  it('404 for a missing product', async () => {
    repo.findBySlug.mockResolvedValue(null);
    await expect(controller.findOne('no-existe')).rejects.toThrow(NotFoundException);
  });

  it('404 for an inactive product: it does not exist for the store', async () => {
    repo.findBySlug.mockResolvedValue({ slug: 'oculta', is_active: false });
    await expect(controller.findOne('oculta')).rejects.toThrow(NotFoundException);
  });
});
