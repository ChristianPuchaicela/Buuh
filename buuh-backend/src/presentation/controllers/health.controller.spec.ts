import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';

describe('HealthController (spec 016)', () => {
  it('200 ok when the database answers', async () => {
    const controller = new HealthController({ query: jest.fn().mockResolvedValue([{ '?column?': 1 }]) } as any);
    await expect(controller.check()).resolves.toEqual({ status: 'ok' });
  });

  it('503 when the database is down, without leaking the error', async () => {
    const controller = new HealthController({ query: jest.fn().mockRejectedValue(new Error('ECONNREFUSED 10.0.0.5:5432')) } as any);
    const error = await controller.check().catch((e) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error.message).not.toContain('10.0.0.5');
  });
});
