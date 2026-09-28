import { ConflictException, NotFoundException } from '@nestjs/common';
import { MarkPaymentRefundedUseCase } from './mark-payment-refunded.use-case';
import { Payment } from '../../infrastructure/database/entities/payment.entity';
import { PaymentStatus } from '../../domain/enums/app-enums';

describe('MarkPaymentRefundedUseCase', () => {
  let manager: { findOne: jest.Mock; update: jest.Mock };
  let useCase: MarkPaymentRefundedUseCase;

  beforeEach(() => {
    manager = { findOne: jest.fn().mockResolvedValue({ id: 'p1' }), update: jest.fn().mockResolvedValue({ affected: 1 }) };
    useCase = new MarkPaymentRefundedUseCase({ manager } as any);
  });

  it('moves REFUND_PENDING → REFUNDED with the date and the note', async () => {
    await expect(useCase.execute('p1', ' Devuelto por transferencia ')).resolves.toEqual({ id: 'p1', status: PaymentStatus.REFUNDED });

    const [entity, criteria, changes] = manager.update.mock.calls[0];
    expect(entity).toBe(Payment);
    expect(criteria).toEqual({ id: 'p1', status: PaymentStatus.REFUND_PENDING });
    expect(changes).toMatchObject({ status: PaymentStatus.REFUNDED, admin_note: 'Devuelto por transferencia' });
    expect(changes.refunded_at).toBeInstanceOf(Date);
  });

  it('keeps the previous note when none is given', async () => {
    await useCase.execute('p1');
    expect(manager.update.mock.calls[0][2]).not.toHaveProperty('admin_note');
  });

  it('409 when the payment has no pending refund', async () => {
    manager.update.mockResolvedValue({ affected: 0 });
    await expect(useCase.execute('p1')).rejects.toThrow(ConflictException);
  });

  it('404 when the payment does not exist', async () => {
    manager.findOne.mockResolvedValue(null);
    await expect(useCase.execute('p1')).rejects.toThrow(NotFoundException);
  });
});
