import { IsOptional, IsString, MaxLength } from 'class-validator';

// Nota opcional del admin al cancelar un pedido o marcar un reembolso (spec 014).
export class AdminNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
