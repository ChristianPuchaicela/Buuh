import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Número de comprobante de un pago manual; la captura va por WhatsApp (spec 009). */
export class RegisterPaymentReferenceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  transaction_code: string;
}
