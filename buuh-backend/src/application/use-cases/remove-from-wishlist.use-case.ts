import { Injectable, NotFoundException } from '@nestjs/common';
import { IWishlistRepository } from '../../domain/repositories/wishlist.repository.interface';

@Injectable()
export class RemoveFromWishlistUseCase {
  constructor(private readonly wishlistRepository: IWishlistRepository) {}

  async execute(userId: string, productId: string): Promise<{ message: string }> {
    try {
      await this.wishlistRepository.removeFromWishlist(userId, productId);
      return { message: 'Eliminado de wishlist' };
    } catch (error) {
      throw new NotFoundException('No se pudo eliminar del wishlist');
    }
  }
}
