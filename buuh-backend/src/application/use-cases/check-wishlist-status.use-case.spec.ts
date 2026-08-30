import { CheckWishlistStatusUseCase } from './check-wishlist-status.use-case';

describe('CheckWishlistStatusUseCase', () => {
  let wishlistRepository: { isInWishlist: jest.Mock };
  let useCase: CheckWishlistStatusUseCase;

  beforeEach(() => {
    wishlistRepository = { isInWishlist: jest.fn() };
    useCase = new CheckWishlistStatusUseCase(wishlistRepository as any);
  });

  it('reports true when the product is in the wishlist', async () => {
    wishlistRepository.isInWishlist.mockResolvedValue(true);

    const result = await useCase.execute('user-1', 'prod-1');

    expect(wishlistRepository.isInWishlist).toHaveBeenCalledWith('user-1', 'prod-1');
    expect(result).toEqual({ isInWishlist: true });
  });

  it('reports false when the product is not in the wishlist', async () => {
    wishlistRepository.isInWishlist.mockResolvedValue(false);

    const result = await useCase.execute('user-1', 'prod-2');

    expect(result).toEqual({ isInWishlist: false });
  });
});
