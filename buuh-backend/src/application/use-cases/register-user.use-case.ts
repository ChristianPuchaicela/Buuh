import { Injectable, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { RegisterUserDto } from '../dtos/register-user.dto';

@Injectable()
export class RegisterUserUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(dto: RegisterUserDto) {
    // 1. Validar si existe
    const existingUser = await this.userRepository.findByEmail(dto.email);
    if (existingUser) {
      throw new ConflictException('El correo ya está registrado');
    }

    // 2. Hash del password (Salting rounds: 10)
    const password_hash = await bcrypt.hash(dto.password, 10);

    // 3. Crear usuario
    const newUser = await this.userRepository.create({
      full_name: dto.full_name,
      email: dto.email,
      password_hash: password_hash,
      // Los defaults (role, is_vip, etc.) se ponen solos por la Entity
    });

    // 4. Retornar sin el password por seguridad
    const { password_hash: _, ...result } = newUser;
    return result;
  }
}