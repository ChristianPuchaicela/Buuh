import { UploadPaymentEvidenceUseCase } from './upload-payment-evidence.use-case';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '../../domain/enums/app-enums';

function buildQueryRunnerMock() {
  const manager = {
    findOne: jest.fn(),
    save: jest.fn((...args: any[]) => Promise.resolve(args.length > 1 ? args[1] : args[0])),
  };
  return {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager,
  };
}

// Cabecera binaria real de un PNG (magic bytes) vs. un archivo que solo *dice* ser imagen.
const PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const FAKE_IMAGE_BUFFER = Buffer.from('esto no es una imagen, aunque el mimetype diga que sí');

describe('UploadPaymentEvidenceUseCase', () => {
  let useCase: UploadPaymentEvidenceUseCase;
  let dataSource: any;
  let queryRunner: ReturnType<typeof buildQueryRunnerMock>;
  let s3Service: { uploadFile: jest.Mock };

  const file = (buffer: Buffer) =>
    ({ buffer, originalname: 'comprobante.png', mimetype: 'image/png' } as any);

  beforeEach(() => {
    jest.clearAllMocks();
    queryRunner = buildQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) };
    s3Service = { uploadFile: jest.fn().mockResolvedValue('s3-key-123') };
    useCase = new UploadPaymentEvidenceUseCase(dataSource, s3Service as any);
  });

  it('rejects a file whose real content is not an image, regardless of the declared mimetype', async () => {
    await expect(
      useCase.execute('order-1', 'user-1', file(FAKE_IMAGE_BUFFER), 'TX-1'),
    ).rejects.toThrow(BadRequestException);
    expect(dataSource.createQueryRunner).not.toHaveBeenCalled();
  });

  it('rejects when the order does not exist', async () => {
    queryRunner.manager.findOne.mockResolvedValue(null);

    await expect(
      useCase.execute('order-1', 'user-1', file(PNG_BUFFER), 'TX-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects when the order belongs to a different user (IDOR)', async () => {
    queryRunner.manager.findOne.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.WAITING_PROOF,
      user: { id: 'owner-user' },
    });

    await expect(
      useCase.execute('order-1', 'someone-else', file(PNG_BUFFER), 'TX-1'),
    ).rejects.toThrow(ForbiddenException);
    expect(s3Service.uploadFile).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('rejects when the order is not awaiting payment', async () => {
    queryRunner.manager.findOne.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.PAID,
      user: { id: 'user-1' },
    });

    await expect(
      useCase.execute('order-1', 'user-1', file(PNG_BUFFER), 'TX-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('uploads the evidence and moves the order to VERIFYING_PAYMENT for its rightful owner', async () => {
    const order = {
      id: 'order-1',
      status: OrderStatus.WAITING_PROOF,
      user: { id: 'user-1' },
      total_amount: 50,
    };
    queryRunner.manager.findOne.mockResolvedValue(order);

    const result = await useCase.execute('order-1', 'user-1', file(PNG_BUFFER), 'TX-1');

    expect(s3Service.uploadFile).toHaveBeenCalled();
    expect(order.status).toBe(OrderStatus.VERIFYING_PAYMENT);
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result.s3_key).toBe('s3-key-123');
  });

  it('moves the order to VERIFYING_PAYMENT when only transaction code is provided without file', async () => {
    const order = {
      id: 'order-1',
      status: OrderStatus.PENDING_PAYMENT,
      user: { id: 'user-1' },
      total_amount: 50,
    };
    queryRunner.manager.findOne.mockResolvedValue(order);

    const result = await useCase.execute('order-1', 'user-1', undefined, 'TX-12345');

    expect(s3Service.uploadFile).not.toHaveBeenCalled();
    expect(order.status).toBe(OrderStatus.VERIFYING_PAYMENT);
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(result.s3_key).toBe('whatsapp-comprobante');
  });
});
