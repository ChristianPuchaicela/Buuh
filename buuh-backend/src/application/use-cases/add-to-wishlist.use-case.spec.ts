import { AddToWishlistUseCase } from './add-to-wishlist.use-case';
import { NotFoundException } from '@nestjs/common';

describe('AddToWishlistUseCase', () => {
  let useCase: AddToWishlistUseCase;
  let wishlistRepository: { addToWishlist: jest.Mock };

  beforeEach(() => {
    wishlistRepository = { addToWishlist: jest.fn() };
    useCase = new AddToWishlistUseCase(wishlistRepository as any);
  });

  it('adds the product to the user wishlist', async () => {
    const item = { id: 'wish-1', user: { id: 'user-1' }, product: { id: 'prod-1' } };
    wishlistRepository.addToWishlist.mockResolvedValue(item);

    const result = await useCase.execute('user-1', 'prod-1');

    expect(wishlistRepository.addToWishlist).toHaveBeenCalledWith('user-1', 'prod-1');
    expect(result).toBe(item);
  });

  it('translates a repository failure (e.g. FK violation) into a NotFoundException', async () => {
    wishlistRepository.addToWishlist.mockRejectedValue(new Error('foreign key violation'));

    await expect(useCase.execute('user-1', 'ghost-product')).rejects.toThrow(NotFoundException);
  });
});
