import { IsString, IsNotEmpty, IsOptional, IsEmail, IsPhoneNumber } from 'class-validator';

export class ShippingAddressDto {
  @IsString()
  @IsNotEmpty()
  full_name: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsNotEmpty()
  street_address: string; // Ej: "Calle Principal 123"

  @IsString()
  @IsNotEmpty()
  city: string; // Cantón (Ej: "Quito")

  @IsString()
  @IsNotEmpty()
  province: string; // Provincia (Ej: "Pichincha")

  @IsString()
  @IsOptional()
  postal_code?: string;

  @IsString()
  @IsOptional()
  reference?: string; // Referencias adicionales
}
