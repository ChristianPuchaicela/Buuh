import { IsEmail, IsString, MinLength, MaxLength, IsNotEmpty, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import { normalizeEmail } from './normalize-email';

export class RegisterUserDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  full_name: string;

  // Sin distinción de mayúsculas: Ana@x.com y ana@x.com son la misma cuenta (spec 016, H7).
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  // bcrypt solo usa los primeros 72 bytes: más largo daría una falsa sensación de seguridad.
  @MaxLength(72, { message: 'La contraseña puede tener como máximo 72 caracteres' })
  @Matches(/(?=.*[a-zA-Z])(?=.*\d)/, {
    message: 'La contraseña debe incluir al menos una letra y un número',
  })
  password: string;
}
