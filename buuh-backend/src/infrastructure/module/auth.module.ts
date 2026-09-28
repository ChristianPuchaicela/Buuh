import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { AuthController } from '../../presentation/controllers/auth.controller';
import { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case';
import { LoginUserUseCase } from '../../application/use-cases/login-user.use-case'; // <--- Nuevo
import { LoginAttemptLimiter } from '../../application/services/login-attempt-limiter';
import { TypeOrmUserRepository } from '../../domain/repositories/typeorm-user.repository';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { User } from '../database/entities/user.entity';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';


@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    // Configuración JWT
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: { expiresIn: '1h' }, // RF-SEC-03: Sesiones cortas
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    RegisterUserUseCase,
    LoginUserUseCase, // <--- Inyectamos el caso de uso
    LoginAttemptLimiter, // intentos de login por IP + correo (spec 016)
    JwtStrategy,
    {
      provide: IUserRepository,
      useClass: TypeOrmUserRepository,
    },
  ],
  exports: [IUserRepository, JwtModule],
})
export class AuthModule {}