import { Injectable } from '@nestjs/common';
import { IWishlistRepository } from '../../domain/repositories/wishlist.repository.interface';

@Injectable()
export class CheckWishlistStatusUseCase {
  constructor(private readonly wishlistRepository: IWishlistRepository) {}

  async execute(userId: string, productId: string): Promise<{ isInWishlist: boolean }> {
    const isInWishlist = await this.wishlistRepository.isInWishlist(userId, productId);
    return { isInWishlist };
  }
}
