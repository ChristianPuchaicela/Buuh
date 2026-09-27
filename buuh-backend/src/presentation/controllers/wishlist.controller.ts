import {
  Controller,
  Post,
  Delete,
  Get,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../infrastructure/auth/guards/jwt-auth.guard';
import { AddToWishlistUseCase } from '../../application/use-cases/add-to-wishlist.use-case';
import { RemoveFromWishlistUseCase } from '../../application/use-cases/remove-from-wishlist.use-case';
import { GetUserWishlistUseCase } from '../../application/use-cases/get-user-wishlist.use-case';
import { CheckWishlistStatusUseCase } from '../../application/use-cases/check-wishlist-status.use-case';

@Controller(['deseos', 'wishlist'])
export class WishlistController {
  constructor(
    private readonly addToWishlistUseCase: AddToWishlistUseCase,
    private readonly removeFromWishlistUseCase: RemoveFromWishlistUseCase,
    private readonly getUserWishlistUseCase: GetUserWishlistUseCase,
    private readonly checkWishlistStatusUseCase: CheckWishlistStatusUseCase,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getMyWishlist(@Request() req) {
    return this.getUserWishlistUseCase.execute(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':productId')
  @HttpCode(HttpStatus.CREATED)
  async addToWishlist(@Request() req, @Param('productId') productId: string) {
    return this.addToWishlistUseCase.execute(req.user.id, productId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':productId')
  @HttpCode(HttpStatus.OK)
  async removeFromWishlist(@Request() req, @Param('productId') productId: string) {
    return this.removeFromWishlistUseCase.execute(req.user.id, productId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(['verificar/:productId', 'check/:productId'])
  async checkWishlistStatus(@Request() req, @Param('productId') productId: string) {
    return this.checkWishlistStatusUseCase.execute(req.user.id, productId);
  }
}
