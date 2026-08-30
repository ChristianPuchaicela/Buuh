import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WishlistItem } from '../database/entities/wishlist.entity';
import { IWishlistRepository } from '../../domain/repositories/wishlist.repository.interface';
import { User } from '../database/entities/user.entity';
import { Product } from '../database/entities/product.entity';

@Injectable()
export class TypeOrmWishlistRepository implements IWishlistRepository {
  constructor(
    @InjectRepository(WishlistItem)
    private readonly repository: Repository<WishlistItem>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  async addToWishlist(userId: string, productId: string): Promise<WishlistItem> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const product = await this.productRepository.findOne({ where: { id: productId } });

    if (!user || !product) {
      throw new Error('Usuario o producto no encontrado');
    }

    const existing = await this.repository.findOne({
      where: { user: { id: userId }, product: { id: productId } },
    });

    if (existing) {
      return existing; // Ya existe, retorna el mismo
    }

    const item = this.repository.create({
      user,
      product,
    });

    return this.repository.save(item);
  }

  async removeFromWishlist(userId: string, productId: string): Promise<void> {
    await this.repository.delete({
      user: { id: userId },
      product: { id: productId },
    });
  }

  async getUserWishlist(userId: string): Promise<WishlistItem[]> {
    return this.repository.find({
      where: { user: { id: userId } },
      relations: ['product'],
      order: { added_at: 'DESC' },
    });
  }

  async isInWishlist(userId: string, productId: string): Promise<boolean> {
    const item = await this.repository.findOne({
      where: {
        user: { id: userId },
        product: { id: productId },
      },
    });
    return !!item;
  }
}
