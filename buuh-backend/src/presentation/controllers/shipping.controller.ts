import { Controller, Get, Query, BadRequestException } from '@nestjs/common';
import { ShippingService } from '../../infrastructure/services/shipping.service';

@Controller(['envios', 'shipping'])
export class ShippingController {
  constructor(private readonly shippingService: ShippingService) {}

  @Get(['provincias', 'provinces'])
  async getProvinces() {
    return this.shippingService.getProvinces();
  }

  @Get(['ciudades', 'cities'])
  async getCitiesByProvince(@Query('province') province: string) {
    if (!province) {
      throw new BadRequestException('Se requiere el parámetro province');
    }
    return this.shippingService.getCitiesByProvince(province);
  }

  @Get(['costo', 'cost'])
  async getShippingCost(@Query('province') province: string, @Query('city') city: string) {
    if (!province || !city) {
      throw new BadRequestException('Se requieren los parámetros province y city');
    }

    const cost = await this.shippingService.getShippingCost(province, city);
    if (cost === null) {
      throw new BadRequestException('No hay tarifa de envío para esta ubicación');
    }

    return { province, city, cost };
  }
}
