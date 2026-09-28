import type { TransformFnParams } from 'class-transformer';

/** Correo recortado y en minúsculas (spec 016, H7). Deja pasar lo que no sea texto para que lo rechace @IsEmail. */
export const normalizeEmail = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
