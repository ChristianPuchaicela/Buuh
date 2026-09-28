// CORRECCIÓN 1: Añadido 'Request' a los imports
import { Controller, Post, Body, Get, HttpCode, HttpStatus, UseGuards, Request, Ip } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../infrastructure/auth/guards/jwt-auth.guard';
import { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case';
import { LoginUserUseCase } from '../../application/use-cases/login-user.use-case';
import { RegisterUserDto } from '../../application/dtos/register-user.dto';
import { LoginUserDto } from '../../application/dtos/login-user.dto';

@Controller(['auth', 'autenticacion'])
export class AuthController {
  constructor(
      private readonly registerUserUseCase: RegisterUserUseCase,
      private readonly loginUserUseCase: LoginUserUseCase,
  ) {}

  @UseGuards(JwtAuthGuard) // Candado puesto
  @Get(['perfil', 'profile'])
  getProfile(@Request() req) {
    // Si llegas aquí, es que el token es válido
    return {
        message: '¡Acceso concedido a zona segura!',
        user_data: req.user
    };
  } // CORRECCIÓN 2: Faltaba esta llave de cierre

  // Límite propio, más estricto que el global: evita registro masivo de cuentas
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post(['registro', 'register'])
  async register(@Body() dto: RegisterUserDto) {
    return this.registerUserUseCase.execute(dto);
  }

  // Límite propio, más estricto que el global: mitiga credential stuffing por IP.
  // Además, LoginUserUseCase limita a 5 fallos por IP + correo (spec 016).
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(['login', 'iniciar-sesion'])
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginUserDto, @Ip() ip: string) {
    return this.loginUserUseCase.execute(dto, ip);
  }
}