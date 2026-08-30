import { IsString, IsNumber, IsNotEmpty, Min, IsArray, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ProductGender } from 'src/domain/enums/app-enums';

export class UpdateProductDto {
  @ApiProperty({ example: 'Camiseta Negra', description: 'Nombre del producto', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 25.50, description: 'Precio unitario', required: false })
  @IsNumber()
  @Min(0.01)
  @IsOptional()
  price?: number;

  @ApiProperty({ example: 'M', description: 'Talla', required: false })
  @IsString()
  @IsOptional()
  size?: string;

  @ApiProperty({ example: 'Adidas', description: 'Marca del producto', required: false })
  @IsString()
  @IsOptional()
  brand?: string;

  @ApiProperty({ example: 10, description: 'Stock disponible', required: false })
  @IsNumber()
  @Min(1)
  @IsOptional()
  stock?: number;

  @ApiProperty({ example: ['http://img.com/foto1.jpg'], required: false })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  images_urls?: string[];

  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ enum: ProductGender, required: false })
  @IsEnum(ProductGender)
  @IsOptional()
  gender?: ProductGender;
}
