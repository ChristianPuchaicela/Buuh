import { IsString, IsNumber, IsNotEmpty, Min, IsArray, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger'; // <--- Importar
import { ProductGender } from 'src/domain/enums/app-enums';

export class CreateProductDto {
  @ApiProperty({ example: 'Camiseta Negra', description: 'Nombre del producto' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 25.50, description: 'Precio unitario' })
  @IsNumber()
  @Min(0.01)
  price: number;

  @ApiProperty({ example: 'M', description: 'Talla' })
  @IsString()
  @IsNotEmpty()
  size: string;

  @ApiProperty({ example: 'Adidas', description: 'Marca del producto' })
  @IsString()
  @IsNotEmpty()
  brand: string;

  @ApiProperty({ example: 10, description: 'Stock disponible' })
  @IsNumber()
  @Min(1)
  stock: number;

  @ApiProperty({ example: ['http://img.com/foto1.jpg'], required: false })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  images_urls?: string[];

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(ProductGender)
  @IsNotEmpty()
  gender: ProductGender;
}