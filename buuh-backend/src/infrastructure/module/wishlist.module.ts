import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WishlistItem } from '../database/entities/wishlist.entity';
import { User } from '../database/entities/user.entity';
import { Product } from '../database/entities/product.entity';
import { WishlistController } from '../../presentation/controllers/wishlist.controller';
import { TypeOrmWishlistRepository } from '../repositories/typeorm-wishlist.repository';
import { IWishlistRepository } from '../../domain/repositories/wishlist.repository.interface';
import { AddToWishlistUseCase } from '../../application/use-cases/add-to-wishlist.use-case';
import { RemoveFromWishlistUseCase } from '../../application/use-cases/remove-from-wishlist.use-case';
import { GetUserWishlistUseCase } from '../../application/use-cases/get-user-wishlist.use-case';
import { CheckWishlistStatusUseCase } from '../../application/use-cases/check-wishlist-status.use-case';
import { AuthModule } from './auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([WishlistItem, User, Product]),
    AuthModule,
  ],
  controllers: [WishlistController],
  providers: [
    AddToWishlistUseCase,
    RemoveFromWishlistUseCase,
    GetUserWishlistUseCase,
    CheckWishlistStatusUseCase,
    {
      provide: IWishlistRepository,
      useClass: TypeOrmWishlistRepository,
    },
  ],
  exports: [IWishlistRepository],
})
export class WishlistModule {}
