import { RegisterUserUseCase } from './register-user.use-case';
import { ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('RegisterUserUseCase', () => {
  let useCase: RegisterUserUseCase;
  let userRepository: { findByEmail: jest.Mock; create: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    userRepository = { findByEmail: jest.fn(), create: jest.fn() };
    useCase = new RegisterUserUseCase(userRepository as any);
  });

  it('rejects registration when the email is already taken', async () => {
    userRepository.findByEmail.mockResolvedValue({ id: 'existing-user' });

    await expect(
      useCase.execute({ full_name: 'A', email: 'a@buuh.com', password: 'abcd1234' } as any),
    ).rejects.toThrow(ConflictException);
    expect(userRepository.create).not.toHaveBeenCalled();
  });

  it('hashes the password with bcrypt (10 rounds) before persisting the user', async () => {
    userRepository.findByEmail.mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-value');
    userRepository.create.mockResolvedValue({
      id: 'new-user',
      full_name: 'A',
      email: 'a@buuh.com',
      password_hash: 'hashed-value',
      role: 'CUSTOMER',
    });

    await useCase.execute({ full_name: 'A', email: 'a@buuh.com', password: 'abcd1234' } as any);

    expect(bcrypt.hash).toHaveBeenCalledWith('abcd1234', 10);
    expect(userRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ password_hash: 'hashed-value', email: 'a@buuh.com' }),
    );
    // La contraseña en texto plano nunca debe llegar al repositorio como campo aparte
    expect(userRepository.create.mock.calls[0][0]).not.toHaveProperty('password');
  });

  it('never leaks the password hash back to the caller', async () => {
    userRepository.findByEmail.mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-value');
    userRepository.create.mockResolvedValue({
      id: 'new-user',
      full_name: 'A',
      email: 'a@buuh.com',
      password_hash: 'hashed-value',
      role: 'CUSTOMER',
    });

    const result = await useCase.execute({ full_name: 'A', email: 'a@buuh.com', password: 'abcd1234' } as any);

    expect(result).not.toHaveProperty('password_hash');
    expect(result).toMatchObject({ id: 'new-user', email: 'a@buuh.com' });
  });
});
