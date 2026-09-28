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

  // 3. Validación automática: si la firma es válida, se busca al usuario por id
  // y se usa su rol ACTUAL de la base (spec 016, H6). Antes se usaba el rol del
  // token: un admin degradado seguía siendo admin hasta que venciera (1 h).
  async validate(payload: { sub?: string; id?: string; email?: string }) {
    const userId = payload.sub || payload.id;
    const user = userId ? await this.userRepository.findById(userId) : null;
    if (!user) {
      throw new UnauthorizedException('Token inválido o usuario no existe');
    }
    return { id: user.id, email: user.email, role: user.role };
  }
}
