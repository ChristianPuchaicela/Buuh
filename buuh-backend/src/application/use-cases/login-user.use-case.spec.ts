import { LoginUserUseCase } from './login-user.use-case';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../../domain/enums/app-enums';
import { LoginAttemptLimiter } from '../services/login-attempt-limiter';

jest.mock('bcrypt');

describe('LoginUserUseCase (spec 016: límite por IP + correo, sin bloqueo de cuenta)', () => {
  let useCase: LoginUserUseCase;
  let userRepository: { findByEmail: jest.Mock; update: jest.Mock };
  let jwtService: { sign: jest.Mock };
  let limiter: LoginAttemptLimiter;

  const user = { id: 'user-1', email: 'test@buuh.com', password_hash: 'hashed', full_name: 'Test', role: UserRole.CUSTOMER };
  const login = (password: string, ip = '1.1.1.1', email = user.email) => useCase.execute({ email, password } as any, ip);

  beforeEach(() => {
    jest.clearAllMocks();
    userRepository = { findByEmail: jest.fn().mockResolvedValue(user), update: jest.fn() };
    jwtService = { sign: jest.fn().mockReturnValue('signed-jwt') };
    limiter = new LoginAttemptLimiter();
    useCase = new LoginUserUseCase(userRepository as any, jwtService as any, limiter);
    (bcrypt.compare as jest.Mock).mockImplementation(async (password: string) => password === 'correcta1');
  });

  it('returns a token signed with id, email and role', async () => {
    const result = await login('correcta1');
    expect(jwtService.sign).toHaveBeenCalledWith({ sub: 'user-1', email: user.email, role: UserRole.CUSTOMER });
    expect(result).toMatchObject({ access_token: 'signed-jwt', user: { id: 'user-1', role: UserRole.CUSTOMER } });
  });

  it('same message for a wrong password and for an unknown email', async () => {
    await expect(login('mala')).rejects.toThrow('Credenciales inválidas');
    userRepository.findByEmail.mockResolvedValueOnce(null);
    await expect(login('mala', '1.1.1.1', 'nadie@buuh.com')).rejects.toThrow('Credenciales inválidas');
  });

  it('after 5 failures from one IP, that IP gets 429 — even with the right password', async () => {
    for (let i = 0; i < 5; i++) await expect(login('mala')).rejects.toThrow(UnauthorizedException);
    const error = await login('correcta1').catch((e) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect(error.getStatus()).toBe(429);
    expect(error.message).toMatch(/Espera 15 minutos/);
  });

  it('the owner can still log in from another IP (an attacker cannot lock the account)', async () => {
    for (let i = 0; i < 5; i++) await expect(login('mala', '6.6.6.6')).rejects.toThrow(UnauthorizedException);
    await expect(login('correcta1', '2.2.2.2')).resolves.toMatchObject({ access_token: 'signed-jwt' });
    expect(userRepository.update).not.toHaveBeenCalled(); // nada se bloquea en la base
  });

  it('a successful login resets the counter', async () => {
    for (let i = 0; i < 4; i++) await expect(login('mala')).rejects.toThrow(UnauthorizedException);
    await login('correcta1');
    for (let i = 0; i < 4; i++) await expect(login('mala')).rejects.toThrow(UnauthorizedException);
    await expect(login('correcta1')).resolves.toBeDefined();
  });

  it('unknown emails are limited too (the limit does not reveal which accounts exist)', async () => {
    userRepository.findByEmail.mockResolvedValue(null);
    for (let i = 0; i < 5; i++) await expect(login('x', '1.1.1.1', 'nadie@buuh.com')).rejects.toThrow(UnauthorizedException);
    await expect(login('x', '1.1.1.1', 'nadie@buuh.com')).rejects.toThrow(/Demasiados intentos/);
  });
});

describe('LoginAttemptLimiter', () => {
  it('the block expires after 15 minutes', () => {
    const limiter = new LoginAttemptLimiter();
    let now = 1_000_000;
    limiter.now = () => now;
    for (let i = 0; i < 5; i++) limiter.registerFailure('ip', 'a@b.c');
    expect(() => limiter.assertAllowed('ip', 'a@b.c')).toThrow(/Demasiados intentos/);
    now += 15 * 60_000;
    expect(() => limiter.assertAllowed('ip', 'a@b.c')).not.toThrow();
  });
});
