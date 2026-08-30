import { RemoveFromWishlistUseCase } from './remove-from-wishlist.use-case';
import { NotFoundException } from '@nestjs/common';

describe('RemoveFromWishlistUseCase', () => {
  let useCase: RemoveFromWishlistUseCase;
  let wishlistRepository: { removeFromWishlist: jest.Mock };

  beforeEach(() => {
    wishlistRepository = { removeFromWishlist: jest.fn() };
    useCase = new RemoveFromWishlistUseCase(wishlistRepository as any);
  });

  it('removes the product from the wishlist and confirms with a message', async () => {
    wishlistRepository.removeFromWishlist.mockResolvedValue(undefined);

    const result = await useCase.execute('user-1', 'prod-1');

    expect(wishlistRepository.removeFromWishlist).toHaveBeenCalledWith('user-1', 'prod-1');
    expect(result).toEqual({ message: 'Eliminado de wishlist' });
  });

  it('wraps a repository failure as a NotFoundException', async () => {
    wishlistRepository.removeFromWishlist.mockRejectedValue(new Error('not found'));

    await expect(useCase.execute('user-1', 'ghost-product')).rejects.toThrow(NotFoundException);
  });
});
