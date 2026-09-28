import { Injectable } from '@nestjs/common';
import { IOrderRepository } from '../../domain/repositories/order.repository.interface';
import { PaymentMethod, PaymentStatus } from '../../domain/enums/app-enums';

/** Número de comprobante comparable: sin espacios ni guiones, en mayúsculas (igual que en el panel). */
export function normalizeReference(reference: string | null | undefined): string {
  return (reference ?? '').replace(/[\s-]/g, '').toUpperCase();
}

export const HISTORY_PAGE_SIZE = 20;

/**
 * Datos del panel del admin sin descargar todo el historial (spec 016, H12):
 * - trabajo abierto completo, con los comprobantes repetidos ya marcados;
 * - historial cerrado paginado;
 * - números del dashboard calculados en SQL.
 */
@Injectable()
export class AdminOrdersUseCase {
  constructor(private readonly orderRepository: IOrderRepository) {}

  async open() {
    const orders = await this.orderRepository.findOpenForAdmin();

    // Pagos manuales por revisar y su número normalizado.
    const pending = orders.flatMap((order) =>
      (order.payments ?? [])
        .filter((p) => p.status === PaymentStatus.PENDING && p.method !== PaymentMethod.DEUNA && p.external_reference)
        .map((payment) => ({ order, payment, reference: normalizeReference(payment.external_reference) }))
        .filter((x) => x.reference),
    );

    // Se busca en TODOS los pedidos (también el historial que no se cargó).
    const matches = await this.orderRepository.findOrderIdsByReferences([...new Set(pending.map((x) => x.reference))]);
    const ordersByReference = new Map<string, Set<string>>();
    for (const { reference, orderId } of matches) {
      if (!ordersByReference.has(reference)) ordersByReference.set(reference, new Set());
      ordersByReference.get(reference)!.add(orderId);
    }

    for (const { order, payment, reference } of pending) {
      const others = [...(ordersByReference.get(reference) ?? [])].filter((id) => id !== order.id);
      Object.assign(payment, { duplicate_reference_order_ids: others });
    }
    return orders;
  }

  async history(page: number, limit = HISTORY_PAGE_SIZE) {
    const { data, total } = await this.orderRepository.findHistoryPaginated(page, limit);
    return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  summary() {
    return this.orderRepository.summary();
  }
}
