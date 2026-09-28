import { Injectable, BadRequestException, ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { DataSource, In } from 'typeorm'; // Para transacciones
import { IOrderRepository } from '../../domain/repositories/order.repository.interface';
import { CreateOrderDto } from '../dtos/create-order.dto';
import { Product } from '../../infrastructure/database/entities/product.entity';
import { Order } from '../../infrastructure/database/entities/order.entity';
import { OrderItem } from '../../infrastructure/database/entities/order-item.entity';
import { OrderStatus } from '../../domain/enums/app-enums';
import { ShippingService } from '../../infrastructure/services/shipping.service';
import { OPEN_ORDER_STATUSES } from '../../domain/order-state-machine';

/**
 * Crea un pedido PENDING_PAYMENT (spec 014):
 * - valida el stock en este momento, pero NO lo descuenta: la prenda se aparta
 *   recién cuando se confirma el pago (OrderTransitionService.confirmPayment);
 * - máximo 1 pedido abierto (sin pagar o en verificación) por cliente.
 */
@Injectable()
export class CreateOrderUseCase {
  private readonly logger = new Logger(CreateOrderUseCase.name);

  constructor(
    private readonly orderRepository: IOrderRepository,
    private readonly dataSource: DataSource,
    private readonly shippingService: ShippingService,
  ) {}

  async execute(userId: string, dto: CreateOrderDto) {
    // 1. Validar y obtener tarifa de envío dinámicamente
    const shippingCost = await this.shippingService.getShippingCost(
      dto.shipping_address.province,
      dto.shipping_address.city
    );

    if (shippingCost === null) {
      throw new BadRequestException('No hay cobertura de envíos para esta ubicación');
    }

    // INICIO DE TRANSACCIÓN (Todo o Nada)
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
        // Bloquea la fila del cliente: dos pedidos simultáneos del mismo
        // cliente se ejecutan uno tras otro y el segundo ve el primero.
        await queryRunner.manager.query('SELECT 1 FROM "users" WHERE "id" = $1 FOR UPDATE', [userId]);

        const openOrder = await queryRunner.manager.findOne(Order, {
            where: { user: { id: userId }, status: In([...OPEN_ORDER_STATUSES]) },
            select: ['id', 'status'],
        });
        if (openOrder) {
            throw new ConflictException({
                statusCode: 409,
                code: 'OPEN_ORDER_EXISTS',
                message: 'Ya tienes un pedido pendiente',
                orderId: openOrder.id,
            });
        }

        let subtotal = 0;
        const orderItems: OrderItem[] = [];
        // Cantidad pedida por producto (el mismo producto puede venir repetido).
        const requested = new Map<string, number>();

        // 2. Procesar cada producto (Verificar Stock y Calcular Precio)
        for (const itemDto of dto.items) {
            // Un producto desactivado no existe para la tienda (spec 016, H4).
            const product = await queryRunner.manager.findOne(Product, {
                where: { id: itemDto.productId, is_active: true },
            });

            if (!product) {
                throw new NotFoundException(`Producto ${itemDto.productId} no encontrado`);
            }

            if (product.stock <= 0) {
                throw new BadRequestException(`${product.name} está agotado`);
            }

            const total = (requested.get(product.id) ?? 0) + itemDto.quantity;
            requested.set(product.id, total);
            if (product.stock < total) {
                throw new BadRequestException(
                    `Stock insuficiente para ${product.name}. ` +
                    `Disponible: ${product.stock}, Solicitado: ${total}`
                );
            }

            // Sin descontar stock: se aparta al confirmar el pago (spec 014).
            const orderItem = new OrderItem();
            orderItem.product = product;
            orderItem.quantity = itemDto.quantity;
            orderItem.price_at_moment = product.price; // Congelamos el precio
            
            subtotal += Number(product.price) * itemDto.quantity;
            orderItems.push(orderItem);
        }

                // 3. Crear la Orden EXPLÍCITAMENTE (sin cascadas) para evitar problemas de persistencia
                const orderData = {
                        user: { id: userId },
                        subtotal: subtotal,
                        shipping_cost: shippingCost,
                        total_amount: subtotal + shippingCost,
                        status: OrderStatus.PENDING_PAYMENT,
                        shipping_address_snapshot: dto.shipping_address,
                } as any;

                const insertResult = await queryRunner.manager.insert(Order, orderData);
                const savedOrderId = insertResult.identifiers[0].id as string;

                // Insertar cada order item explícitamente
                for (const it of orderItems) {
                    const itemData = {
                        price_at_moment: it.price_at_moment,
                        quantity: it.quantity,
                        order: { id: savedOrderId },
                        product: { id: (it.product as any)?.id },
                    } as any;

                    await queryRunner.manager.insert(OrderItem, itemData);
                }

                const savedOrder = await queryRunner.manager.findOne(Order, { where: { id: savedOrderId } });

                // CONFIRMAR TRANSACCIÓN
        await queryRunner.commitTransaction();
        
        return {
            message: 'Orden creada exitosamente',
            id: savedOrder?.id,
            total: savedOrder?.total_amount,
        };

    } catch (error) {
        this.logger.error(`Error creando orden para usuario ${userId}: ${(error as Error).message}`, (error as Error).stack);
        await queryRunner.rollbackTransaction();
        throw error;
    } finally {
        await queryRunner.release();
    }
  }
}