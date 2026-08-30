import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShippingRate } from '../database/entities/shipping-rate.entity';

@Injectable()
export class ShippingService {
  constructor(
    @InjectRepository(ShippingRate)
    private readonly shippingRepository: Repository<ShippingRate>,
  ) {}

  async getProvinces(): Promise<string[]> {
    const rates = await this.shippingRepository.find({
      where: { is_active: true },
    });

    const provinces = [...new Set(rates.map(r => r.province))];
    return provinces.sort();
  }

  async getCitiesByProvince(province: string): Promise<string[]> {
    const rates = await this.shippingRepository.find({
      where: { province, is_active: true },
    });

    const cities = rates.map(r => r.city);
    return [...new Set(cities)].sort();
  }

  async getShippingCost(province: string, city: string): Promise<number | null> {
    const rate = await this.shippingRepository.findOne({
      where: { province, city, is_active: true },
    });

    return rate ? parseFloat(rate.cost.toString()) : null;
  }
}
