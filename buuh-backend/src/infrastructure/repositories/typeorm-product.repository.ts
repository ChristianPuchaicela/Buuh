import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../database/entities/product.entity';
import { IProductRepository, PaginatedResult } from '../../domain/repositories/product.repository.interface';
import { ProductGender } from 'src/domain/enums/app-enums';

@Injectable()
export class TypeOrmProductRepository implements IProductRepository {
  constructor(
    @InjectRepository(Product)
    private readonly typeOrmRepo: Repository<Product>,
  ) {}

  async create(product: Partial<Product>): Promise<Product> {
    const newProduct = this.typeOrmRepo.create(product);
    return this.typeOrmRepo.save(newProduct);
  }

  async findAll(filters?: { gender?: ProductGender }): Promise<Product[]> {
    const queryOptions: any = {
      where: { is_active: true }, 
      order: { name: 'ASC' }
    };

    if (filters?.gender) {
      queryOptions.where.gender = filters.gender;
    }

    return await this.typeOrmRepo.find(queryOptions);
  }

  async findAllPaginated(filters: {
    gender?: ProductGender;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<Product>> {
    const where: any = { is_active: true };
    if (filters.gender) {
      where.gender = filters.gender;
    }

    const [data, total] = await this.typeOrmRepo.findAndCount({
      where,
      order: { name: 'ASC' },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    });

    return { data, total };
  }

  async findBySlug(slug: string): Promise<Product | null> {
    return this.typeOrmRepo.findOne({ where: { slug } });
  }

  async update(slug: string, update: Partial<Product>): Promise<Product> {
    const product = await this.typeOrmRepo.findOne({ where: { slug } });
    if (!product) throw new Error('Producto no encontrado');
    Object.assign(product, update);
    return this.typeOrmRepo.save(product);
  }

  async delete(slug: string): Promise<void> {
    const product = await this.typeOrmRepo.findOne({ where: { slug } });
    if (!product) throw new Error('Producto no encontrado');
    await this.typeOrmRepo.remove(product);
  }
}