import { Injectable } from '@nestjs/common';
import { IWishlistRepository } from '../../domain/repositories/wishlist.repository.interface';
import { WishlistItem } from '../../infrastructure/database/entities/wishlist.entity';

@Injectable()
export class GetUserWishlistUseCase {
  constructor(private readonly wishlistRepository: IWishlistRepository) {}

  async execute(userId: string): Promise<WishlistItem[]> {
    return this.wishlistRepository.getUserWishlist(userId);
  }
}
