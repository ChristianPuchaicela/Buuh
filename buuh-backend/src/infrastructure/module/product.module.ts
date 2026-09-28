import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductController } from '../../presentation/controllers/product.controller';
import { CreateProductUseCase } from '../../application/use-cases/create-product.use-case';
import { TypeOrmProductRepository } from '../repositories/typeorm-product.repository';
import { IProductRepository } from '../../domain/repositories/product.repository.interface';
import { UpdateProductUseCase } from '../../application/use-cases/update-product.use-case';
import { DeleteProductUseCase } from '../../application/use-cases/delete-product.use-case';
import { Product } from '../database/entities/product.entity';
import { AuthModule } from './auth.module';
import { ImageModule } from './image.module';


@Module({
  imports: [
      TypeOrmModule.forFeature([Product]),
      AuthModule,
      ImageModule, // ProductImagesService: asociar imágenes subidas (spec 013)
  ],
  controllers: [ProductController],
  providers: [
    CreateProductUseCase,
    UpdateProductUseCase,
    DeleteProductUseCase,
    {
      provide: IProductRepository,
      useClass: TypeOrmProductRepository,
    },
  ],
  exports: [IProductRepository],
})
export class ProductModule {}