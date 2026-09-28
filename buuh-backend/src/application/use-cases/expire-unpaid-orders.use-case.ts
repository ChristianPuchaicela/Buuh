import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { OrderTransitionService } from '../services/order-transition.service';

const EVERY_MS = 15 * 60_000;

/**
 * Vence los pedidos sin pagar con más de 24 h (spec 014). Corre al arrancar y
 * cada 15 minutos. No usa @nestjs/schedule: un intervalo basta y evita una
 * dependencia. Con varias instancias del backend correría en todas, sin
 * problema: la transición es condicional y solo una la aplica.
 */
@Injectable()
export class ExpireUnpaidOrdersUseCase implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ExpireUnpaidOrdersUseCase.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly dataSource: DataSource,
    private readonly transitions: OrderTransitionService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    void this.run();
    this.timer = setInterval(() => void this.run(), EVERY_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run(now = new Date()): Promise<string[]> {
    try {
      const expired = await this.dataSource.transaction((manager) => this.transitions.expireUnpaid(manager, now));
      if (expired.length) this.logger.log(`Pedidos sin pagar vencidos: ${expired.join(', ')}`);
      return expired;
    } catch (error) {
      this.logger.error('No se pudieron vencer los pedidos sin pagar', (error as Error).stack);
      return [];
    }
  }
}
