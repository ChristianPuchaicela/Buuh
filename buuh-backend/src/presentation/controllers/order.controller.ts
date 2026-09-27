import { Controller, Post, Get, Body, UseGuards, Request, NotFoundException, ForbiddenException, Inject, Query } from '@nestjs/common';
import { JwtAuthGuard } from '../../infrastructure/auth/guards/jwt-auth.guard';
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';
import { CreateOrderDto } from '../../application/dtos/create-order.dto';
import { Patch, Param } from '@nestjs/common';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { OrderStatus, UserRole } from '../../domain/enums/app-enums';
import { ShipOrderUseCase } from '../../application/use-cases/ship-order.use-case';
import { FindAllOrdersUseCase } from '../../application/use-cases/find-all-orders.use-case'; // <--- IMPORTAR
import { UpdateOrderStatusUseCase } from '../../application/use-cases/update-order-status.use-case';
import { FindUserOrdersUseCase } from '../../application/use-cases/find-user-orders.use-case';
import { UpdateOrderStatusDto } from 'src/application/dtos/update-order-status.dto';
import { IOrderRepository } from '../../domain/repositories/order.repository.interface';

@Controller(['pedidos', 'orders'])
export class OrderController {
  constructor(
    private readonly createOrderUseCase: CreateOrderUseCase,
    private readonly shipOrderUseCase: ShipOrderUseCase,
    private readonly findAllOrdersUseCase: FindAllOrdersUseCase,
    private readonly updateOrderStatusUseCase: UpdateOrderStatusUseCase,
    private readonly findUserOrdersUseCase: FindUserOrdersUseCase,
    @Inject('IOrderRepository')
    private readonly orderRepository: IOrderRepository,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch([':id/enviar', ':id/ship'])
  async shipOrder(
    @Param('id') id: string,
    @Body('tracking_number') trackingNumber: string,
  ) {
    return this.shipOrderUseCase.execute(id, trackingNumber);
  }
  
  @UseGuards(JwtAuthGuard) // <--- Solo usuarios logueados pueden crear
  @Post()
  async create(@Request() req, @Body() dto: CreateOrderDto) {
    const userId = req.user.id;
    // req.user viene del token JWT que configuramos antes
    return this.createOrderUseCase.execute(userId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get()
  async findAll(@Query('page') pageParam?: string, @Query('limit') limitParam?: string) {
    const page = Number(pageParam);
    const limit = Number(limitParam);
    const isPaginated = Number.isInteger(page) && page > 0 && Number.isInteger(limit) && limit > 0;

    return this.findAllOrdersUseCase.execute(
      isPaginated ? page : undefined,
      isPaginated ? Math.min(limit, 100) : undefined,
    );
  }

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Patch([':id/estado', ':id/status'])
async updateStatus(
  @Param('id') id: string,
  @Body() dto: UpdateOrderStatusDto,
) {
  return this.updateOrderStatusUseCase.execute(id, dto.status, dto.tracking_number);
}

    @UseGuards(JwtAuthGuard)
    @Get(['mis-pedidos', 'my-orders'])
    async findMyOrders(@Request() req) {
    const userId = req.user.id; // Extraemos el ID del Token JWT
    return this.findUserOrdersUseCase.execute(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async findOne(@Param('id') id: string, @Request() req) {
    const order = await this.orderRepository.findById(id);

    if (!order) {
      throw new NotFoundException('Orden no encontrada');
    }

    // Solo el dueño del pedido o un admin pueden verlo
    const isOwner = (order as any).user?.id === req.user.id;
    if (!isOwner && req.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('No tienes permisos para ver esta orden');
    }

    return order;
  }

}