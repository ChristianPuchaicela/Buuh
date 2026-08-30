import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { IUserRepository } from '../../../domain/repositories/user.repository.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly userRepository: IUserRepository,
  ) {
    super({
      // 1. Extraer el token del Header "Authorization: Bearer <token>"
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      
      // SOLUCIÓN: Agregamos '!' al final para asegurar que no es null/undefined
      secretOrKey: configService.get<string>('JWT_SECRET')!, 
    });
  }

  // 3. Validación automática: Si el token es válido, esto se ejecuta
  async validate(payload: any) {
  const user = await this.userRepository.findByEmail(payload.email);

  if (!user) {
    throw new UnauthorizedException('Token inválido o usuario no existe');
  }

  if (user.lockout_until && user.lockout_until > new Date()) {
    throw new UnauthorizedException('Cuenta bloqueada temporalmente');
  }

  const userId = payload.sub || payload.id;
  return { id: userId, email: payload.email, role: payload.role };
}
}