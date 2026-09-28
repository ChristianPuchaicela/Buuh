import { IsString, IsNotEmpty, IsArray, ValidateNested, IsUUID, IsInt, Min, IsEmail, IsOptional, ArrayNotEmpty, ArrayMaxSize, MaxLength, Matches, Length } from 'class-validator';
import { Type } from 'class-transformer';

class OrderItemDto {
  @IsUUID()
  productId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}

// Límites de longitud (spec 016, H8): antes se aceptaban textos de 50 000
// caracteres que se guardaban tal cual en la base.
class ShippingAddressDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  full_name: string;

  @IsEmail()
  @IsNotEmpty()
  @MaxLength(254)
  email: string;

  @IsString()
  @Length(7, 20)
  @Matches(/^[0-9+()\-\s]+$/, { message: 'El teléfono solo puede tener números, espacios, +, - y paréntesis' })
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  street_address: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  province: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city: string; // Cantón

  @IsString()
  @IsOptional()
  @MaxLength(20)
  postal_code?: string;

  @IsString()
  @IsOptional()
  @MaxLength(250)
  reference?: string;
}

export class CreateOrderDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];

  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shipping_address: ShippingAddressDto;
}