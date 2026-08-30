import { GetUserWishlistUseCase } from './get-user-wishlist.use-case';

describe('GetUserWishlistUseCase', () => {
  it("delegates straight to the repository with the user's id", async () => {
    const items = [{ id: 'wish-1' }, { id: 'wish-2' }];
    const wishlistRepository = { getUserWishlist: jest.fn().mockResolvedValue(items) };
    const useCase = new GetUserWishlistUseCase(wishlistRepository as any);

    const result = await useCase.execute('user-1');

    expect(wishlistRepository.getUserWishlist).toHaveBeenCalledWith('user-1');
    expect(result).toBe(items);
  });
});
