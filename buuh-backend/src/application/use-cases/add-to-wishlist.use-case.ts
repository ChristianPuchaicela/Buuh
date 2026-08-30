import { Injectable, NotFoundException } from '@nestjs/common';
import { IWishlistRepository } from '../../domain/repositories/wishlist.repository.interface';
import { WishlistItem } from '../../infrastructure/database/entities/wishlist.entity';

@Injectable()
export class AddToWishlistUseCase {
  constructor(private readonly wishlistRepository: IWishlistRepository) {}

  async execute(userId: string, productId: string): Promise<WishlistItem> {
    try {
      return await this.wishlistRepository.addToWishlist(userId, productId);
    } catch (error) {
      throw new NotFoundException('Producto o usuario no encontrado');
    }
  }
}
