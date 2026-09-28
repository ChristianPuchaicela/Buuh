import { Controller, Post, Get, Body, UseGuards, NotFoundException, Param, Query, Patch, Delete, HttpCode, HttpStatus, HttpException } from '@nestjs/common';
import { JwtAuthGuard } from '../../infrastructure/auth/guards/jwt-auth.guard';
import { CreateProductUseCase } from '../../application/use-cases/create-product.use-case';
import { CreateProductDto } from '../../application/dtos/create-product.dto';
import { IProductRepository } from '../../domain/repositories/product.repository.interface';
import { UpdateProductUseCase } from '../../application/use-cases/update-product.use-case';
import { UpdateProductDto } from '../../application/dtos/update-product.dto';
import { DeleteProductUseCase } from '../../application/use-cases/delete-product.use-case';
import { Roles } from 'src/infrastructure/auth/decorators/roles.decorator';
import { ProductGender, UserRole } from 'src/domain/enums/app-enums';
import { RolesGuard } from 'src/infrastructure/auth/guards/roles.guard';
import { SkipThrottle } from '@nestjs/throttler';

@Controller(['productos', 'products'])
export class ProductController {
  constructor(
    private readonly createProductUseCase: CreateProductUseCase,
    private readonly updateProductUseCase: UpdateProductUseCase,
    private readonly deleteProductUseCase: DeleteProductUseCase,
    private readonly productRepository: IProductRepository, // Inyectamos repo directo para lectura simple (CQRS simplificado)
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard) // <--- Solo usuarios logueados pueden crear
  @Roles(UserRole.ADMIN) // <--- Solo ADMIN puede crear
  @Post()
  async create(@Body() dto: CreateProductDto) {
    return this.createProductUseCase.execute(dto);
  }

  // Lecturas públicas fuera del límite global por IP (spec 015): con render en
  // el servidor, todas las visitas llegan desde la IP del frontend.
  @SkipThrottle()
  @Get()
  async findAll(
    @Query('gender') gender?: ProductGender,
    @Query('page') pageParam?: string,
    @Query('limit') limitParam?: string,
  ) {
    // Paginación opt-in: sin `page`/`limit` se mantiene el comportamiento
    // de siempre (catálogo completo), para no romper a quien ya lo consume así.
    const page = Number(pageParam);
    const limit = Number(limitParam);

    if (Number.isInteger(page) && page > 0 && Number.isInteger(limit) && limit > 0) {
      const safeLimit = Math.min(limit, 100); // tope defensivo por página
      const { data, total } = await this.productRepository.findAllPaginated({
        gender,
        page,
        limit: safeLimit,
      });

      return {
        data,
        total,
        page,
        limit: safeLimit,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      };
    }

    return this.productRepository.findAll({ gender });
  }

  @SkipThrottle()
  @Get(':slug')
  async findOne(@Param('slug') slug: string) {
    const product = await this.productRepository.findBySlug(slug);
    // Un producto inactivo no existe para la tienda (spec 015: 404 real).
    if (!product || !product.is_active) {
      throw new NotFoundException(`Producto con slug '${slug}' no encontrado`);
    }
    return product;
  }
  

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch(':slug')
  async update(
    @Param('slug') slug: string,
    @Body() dto: UpdateProductDto
  ) {
    try {
      return await this.updateProductUseCase.execute(slug, dto);
    } catch (e) {
      // Errores HTTP (ej. 400 por imágenes inválidas, spec 013) pasan tal cual;
      // el resto viene del repositorio ("Producto no encontrado").
      if (e instanceof HttpException) throw e;
      throw new NotFoundException(e.message);
    }
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Delete(':slug')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('slug') slug: string) {
    try {
      await this.deleteProductUseCase.execute(slug);
      return;
    } catch (e) {
      throw new NotFoundException(e.message);
    }
  }
}