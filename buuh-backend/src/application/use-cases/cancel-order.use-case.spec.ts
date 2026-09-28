import { ConflictException, NotFoundException } from '@nestjs/common';
import { CancelOrderUseCase } from './cancel-order.use-case';
import { CancellationReason, OrderStatus, PaymentStatus } from '../../domain/enums/app-enums';

describe('CancelOrderUseCase', () => {
  let queryRunner: any;
  let transitions: { transition: jest.Mock };
  let paymentsQb: any;
  let useCase: CancelOrderUseCase;

  beforeEach(() => {
    paymentsQb = { update: jest.fn(), set: jest.fn(), where: jest.fn(), execute: jest.fn().mockResolvedValue({ affected: 1 }) };
    for (const m of ['update', 'set', 'where']) paymentsQb[m].mockReturnValue(paymentsQb);
    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager: { findOne: jest.fn(), createQueryBuilder: jest.fn().mockReturnValue(paymentsQb) },
    };
    transitions = { transition: jest.fn().mockResolvedValue(true) };
    useCase = new CancelOrderUseCase({ createQueryRunner: () => queryRunner } as any, transitions as any);
  });

  it('cancels an unpaid order as ADMIN_CANCELLED and expires its pending Deuna charge', async () => {
    queryRunner.manager.findOne.mockResolvedValue({ id: 'o1', status: OrderStatus.PENDING_PAYMENT });

    await expect(useCase.execute('o1', '  Cliente pidió cambiar talla ')).resolves.toEqual({ id: 'o1', status: OrderStatus.CANCELLED });

    expect(transitions.transition).toHaveBeenCalledWith(queryRunner.manager, 'o1', [OrderStatus.PENDING_PAYMENT], OrderStatus.CANCELLED, {
      cancellation: { reason: CancellationReason.ADMIN_CANCELLED, note: 'Cliente pidió cambiar talla' },
    });
    expect(paymentsQb.set).toHaveBeenCalledWith({ status: PaymentStatus.EXPIRED });
    expect(paymentsQb.where.mock.calls[0][1]).toEqual({ orderId: 'o1', pending: PaymentStatus.PENDING });
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
  });

  it('404 when the order does not exist', async () => {
    queryRunner.manager.findOne.mockResolvedValue(null);
    await expect(useCase.execute('o1')).rejects.toThrow(NotFoundException);
  });

  it('409 for an order in verification (approve or reject its payment instead) or any other status', async () => {
    transitions.transition.mockResolvedValue(false);

    queryRunner.manager.findOne.mockResolvedValue({ id: 'o1', status: OrderStatus.VERIFYING_PAYMENT });
    await expect(useCase.execute('o1')).rejects.toThrow('aprueba o rechaza');

    queryRunner.manager.findOne.mockResolvedValue({ id: 'o1', status: OrderStatus.PAID });
    await expect(useCase.execute('o1')).rejects.toThrow(ConflictException);

    expect(paymentsQb.execute).not.toHaveBeenCalled();
    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
  });
});
