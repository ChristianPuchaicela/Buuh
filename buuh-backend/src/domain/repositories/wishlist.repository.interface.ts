import { WishlistItem } from '../../infrastructure/database/entities/wishlist.entity';
import { Product } from '../../infrastructure/database/entities/product.entity';

export abstract class IWishlistRepository {
  abstract addToWishlist(userId: string, productId: string): Promise<WishlistItem>;
  abstract removeFromWishlist(userId: string, productId: string): Promise<void>;
  abstract getUserWishlist(userId: string): Promise<WishlistItem[]>;
  abstract isInWishlist(userId: string, productId: string): Promise<boolean>;
}
