import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';
import { UserRole } from '../../../domain/enums/app-enums';

describe('JwtStrategy (spec 016: rol desde la base)', () => {
  const repo = { findById: jest.fn() };
  const strategy = new JwtStrategy({ get: () => 'secreto' } as any, repo as any);

  it('uses the CURRENT role from the database, not the one in the token', async () => {
    repo.findById.mockResolvedValue({ id: 'u1', email: 'a@b.c', role: UserRole.CUSTOMER });
    await expect(strategy.validate({ sub: 'u1', email: 'a@b.c', role: UserRole.ADMIN } as any)).resolves.toEqual({
      id: 'u1',
      email: 'a@b.c',
      role: UserRole.CUSTOMER,
    });
  });

  it('401 when the user no longer exists or the token has no subject', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(strategy.validate({ sub: 'u1' })).rejects.toThrow(UnauthorizedException);
    await expect(strategy.validate({})).rejects.toThrow(UnauthorizedException);
  });
});
