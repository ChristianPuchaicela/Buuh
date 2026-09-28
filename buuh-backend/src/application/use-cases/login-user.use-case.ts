import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { LoginUserDto } from '../dtos/login-user.dto';
import { LoginAttemptLimiter } from '../services/login-attempt-limiter';

@Injectable()
export class LoginUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly jwtService: JwtService,
    private readonly limiter: LoginAttemptLimiter,
  ) {}

  /**
   * `ip`: IP real del cliente (req.ip con `trust proxy`, spec 016). Los fallos
   * se cuentan por IP + correo; la cuenta nunca queda bloqueada para su dueño.
   * El correo ya llega normalizado (minúsculas) desde el DTO.
   */
  async execute(dto: LoginUserDto, ip: string) {
    // Igual para correos inexistentes: el límite no revela si la cuenta existe.
    this.limiter.assertAllowed(ip, dto.email);

    const user = await this.userRepository.findByEmail(dto.email);
    const isPasswordValid = user ? await bcrypt.compare(dto.password, user.password_hash) : false;

    if (!user || !isPasswordValid) {
      this.limiter.registerFailure(ip, dto.email);
      throw new UnauthorizedException('Credenciales inválidas');
    }

    this.limiter.reset(ip, dto.email);

    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        full_name: user.full_name,
      },
    };
  }
}
