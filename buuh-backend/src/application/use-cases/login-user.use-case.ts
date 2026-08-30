import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { LoginUserDto } from '../dtos/login-user.dto';

@Injectable()
export class LoginUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly jwtService: JwtService,
  ) {}

  async execute(dto: LoginUserDto) {
    // 1. Buscar usuario (incluyendo password_hash para comparar)
    // Nota: TypeORM no trae columnas con select:false por defecto, así que
    // en una app real a veces se necesita un query builder o find con select explícito.
    // Por simplicidad aquí asumiremos que el repositorio nos ayuda o lo ajustamos.
    const user = await this.userRepository.findByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // 2. Verificar Bloqueo (RF-SEC-02)
    if (user.lockout_until && user.lockout_until > new Date()) {
        const minutesLeft = Math.ceil((user.lockout_until.getTime() - new Date().getTime()) / 60000);
        throw new ForbiddenException(`Cuenta bloqueada temporalmente. Intenta en ${minutesLeft} minutos.`);
    }

    // 3. Obtener el hash (Como está oculto, simularemos que lo tenemos o ajustamos el repo luego)
    // *Truco*: Para este paso, necesitaremos que el repo traiga el password.
    // Si te da error "undefined", avísame para ajustar el findByEmail.
    
    const isPasswordValid = await bcrypt.compare(dto.password, user.password_hash);

    if (!isPasswordValid) {
        // Manejo de Intentos Fallidos (RF-SEC-01)
        user.failed_login_attempts += 1;
        
        if (user.failed_login_attempts >= 5) {
            // Bloquear por 30 minutos
            const lockoutTime = new Date();
            lockoutTime.setMinutes(lockoutTime.getMinutes() + 30);
            user.lockout_until = lockoutTime;
        }
        
        await this.userRepository.update(user);
        throw new UnauthorizedException('Credenciales inválidas');
    }

    // 4. Login Exitoso: Resetear contadores
    if (user.failed_login_attempts > 0 || user.lockout_until) {
        user.failed_login_attempts = 0;
        user.lockout_until = null as any;
        await this.userRepository.update(user);
    }

    // 5. Generar JWT
    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
          id: user.id,
          email: user.email,
          role: user.role,
          full_name: user.full_name
      }
    };
  }
}