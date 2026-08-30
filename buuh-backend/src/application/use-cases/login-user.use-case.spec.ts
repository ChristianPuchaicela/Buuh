import { LoginUserUseCase } from './login-user.use-case';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../../domain/enums/app-enums';

jest.mock('bcrypt');

describe('LoginUserUseCase', () => {
  let useCase: LoginUserUseCase;
  let userRepository: { findByEmail: jest.Mock; update: jest.Mock };
  let jwtService: { sign: jest.Mock };

  const baseUser = () => ({
    id: 'user-1',
    email: 'test@buuh.com',
    password_hash: 'hashed-password',
    full_name: 'Test User',
    role: UserRole.CUSTOMER,
    failed_login_attempts: 0,
    lockout_until: null as Date | null,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    userRepository = { findByEmail: jest.fn(), update: jest.fn() };
    jwtService = { sign: jest.fn().mockReturnValue('signed-jwt') };
    useCase = new LoginUserUseCase(userRepository as any, jwtService as any);
  });

  it('rejects when the user does not exist', async () => {
    userRepository.findByEmail.mockResolvedValue(null);

    await expect(
      useCase.execute({ email: 'ghost@buuh.com', password: 'whatever' } as any),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects while the account is locked out, without even checking the password', async () => {
    const user = baseUser();
    user.lockout_until = new Date(Date.now() + 10 * 60_000);
    userRepository.findByEmail.mockResolvedValue(user);

    await expect(
      useCase.execute({ email: user.email, password: 'whatever' } as any),
    ).rejects.toThrow(ForbiddenException);
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  it('increments failed_login_attempts on a wrong password', async () => {
    const user = baseUser();
    user.failed_login_attempts = 2;
    userRepository.findByEmail.mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(
      useCase.execute({ email: user.email, password: 'wrong' } as any),
    ).rejects.toThrow(UnauthorizedException);

    expect(userRepository.update).toHaveBeenCalledWith(
      expect.objectContaining({ failed_login_attempts: 3 }),
    );
  });

  it('locks the account for 30 minutes after the 5th failed attempt (RF-SEC-01)', async () => {
    const user = baseUser();
    user.failed_login_attempts = 4;
    userRepository.findByEmail.mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(
      useCase.execute({ email: user.email, password: 'wrong' } as any),
    ).rejects.toThrow(UnauthorizedException);

    const [savedUser] = userRepository.update.mock.calls[0];
    expect(savedUser.failed_login_attempts).toBe(5);
    expect(savedUser.lockout_until).toBeInstanceOf(Date);
    expect(savedUser.lockout_until.getTime()).toBeGreaterThan(Date.now() + 29 * 60_000);
  });

  it('resets failed attempts and returns a signed token on success', async () => {
    const user = baseUser();
    user.failed_login_attempts = 3;
    userRepository.findByEmail.mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    const result = await useCase.execute({ email: user.email, password: 'correct' } as any);

    expect(userRepository.update).toHaveBeenCalledWith(
      expect.objectContaining({ failed_login_attempts: 0, lockout_until: null }),
    );
    expect(jwtService.sign).toHaveBeenCalledWith({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    expect(result).toEqual({
      access_token: 'signed-jwt',
      user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name },
    });
  });

  it('does not touch the record when login succeeds and it was already clean', async () => {
    const user = baseUser();
    userRepository.findByEmail.mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    await useCase.execute({ email: user.email, password: 'correct' } as any);

    expect(userRepository.update).not.toHaveBeenCalled();
  });
});
