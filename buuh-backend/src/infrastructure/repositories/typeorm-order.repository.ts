import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order } from '../database/entities/order.entity';
import { ShippingRate } from '../database/entities/shipping-rate.entity';
import { IOrderRepository } from '../../domain/repositories/order.repository.interface';
import { PaginatedResult } from '../../domain/repositories/product.repository.interface';

@Injectable()
export class TypeOrmOrderRepository implements IOrderRepository {
  constructor(
    @InjectRepository(Order)
    private readonly repository: Repository<Order>, // <--- ASEGURAMOS QUE SE LLAME "repository"

    @InjectRepository(ShippingRate)
    private readonly shippingRepository: Repository<ShippingRate>,
  ) {}

  async create(order: Order): Promise<Order> {
    return this.repository.save(order);
  }

  // MÉTODO NUEVO PARA EL ADMIN
  async findAll(): Promise<Order[]> {
    return this.repository.find({
      relations: ['items', 'items.product', 'user', 'payments', 'payments.evidence'],
      order: { created_at: 'DESC' }
    });
  }

  async findAllPaginated(page: number, limit: number): Promise<PaginatedResult<Order>> {
    const [data, total] = await this.repository.findAndCount({
      relations: ['items', 'items.product', 'user', 'payments', 'payments.evidence'],
      order: { created_at: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data, total };
  }

  async findShippingRate(province: string, city: string): Promise<ShippingRate | null> {
    return this.shippingRepository.findOne({ 
        where: { province, city, is_active: true } 
    });
  }
  async findById(id: string): Promise<Order | null> {
    return this.repository.findOne({ 
        where: { id },
        relations: ['items', 'items.product', 'user', 'payments', 'payments.evidence']
    });
  }
  async save(order: Order): Promise<Order> {
    return this.repository.save(order);
  }
  
  async findByUserId(userId: string): Promise<Order[]> {
    return this.repository.find({
      where: { user: { id: userId } },
      relations: ['items', 'items.product', 'payments', 'payments.evidence'],
      order: { created_at: 'DESC' }
    });
  }
}