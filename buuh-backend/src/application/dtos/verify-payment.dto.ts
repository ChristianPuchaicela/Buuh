import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

// PATCH /pagos/verificar/:paymentId (spec 014). El motivo es obligatorio al
// rechazar; lo valida el caso de uso porque depende de is_approved.
export class VerifyPaymentDto {
  @IsBoolean()
  is_approved: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  admin_note?: string;
}
