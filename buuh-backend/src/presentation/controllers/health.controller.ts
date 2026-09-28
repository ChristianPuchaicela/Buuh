import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { DataSource } from 'typeorm';

/**
 * Salud del servicio para la plataforma de deploy (spec 016, H13). Solo dice
 * "ok" o 503: no expone versiones ni datos internos.
 */
@Controller(['salud', 'health'])
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @SkipThrottle()
  @Get()
  async check() {
    try {
      await this.dataSource.query('SELECT 1');
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Base de datos no disponible');
    }
  }
}
