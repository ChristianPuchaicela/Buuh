import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import sharp from 'sharp';

// Firmas binarias ("magic bytes") de los formatos aceptados para fotos de
// producto. El mimetype que declara el cliente puede falsificarse.
const SIGNATURES: { format: string; check: (b: Buffer) => boolean }[] = [
  { format: 'jpeg', check: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    format: 'png',
    check: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    format: 'webp',
    check: (b) => b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
];

export const MAX_OUTPUT_SIDE_PX = 1600;
// Protección contra "bombas de descompresión" (imágenes pequeñas en bytes
// pero gigantes en píxeles).
export const MAX_INPUT_PIXELS = 50_000_000;
const WEBP_QUALITY = 80;

export interface ProcessedImage {
  data: Buffer;
  mime: 'image/webp';
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string;
}

export function detectImageFormat(buffer: Buffer): string | null {
  return SIGNATURES.find(({ check }) => check(buffer))?.format ?? null;
}

/**
 * Normaliza una foto de producto (spec 013):
 * - acepta solo JPEG, PNG o WebP reales (por firma, no por extensión);
 * - aplica la rotación EXIF (fotos de celular en vertical) y luego descarta
 *   TODOS los metadatos (sharp no copia EXIF/GPS salvo que se pida);
 * - redimensiona a ≤ 1600 px del lado mayor, sin agrandar;
 * - re-codifica a WebP: lo que se guarda es una imagen nueva generada por el
 *   servidor, nunca el archivo original.
 */
@Injectable()
export class ImageProcessorService {
  async process(input: Buffer): Promise<ProcessedImage> {
    if (!detectImageFormat(input)) {
      throw new BadRequestException('El archivo no es una imagen JPEG, PNG o WebP válida');
    }

    let output: { data: Buffer; info: sharp.OutputInfo };
    try {
      output = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' })
        .rotate()
        .resize({ width: MAX_OUTPUT_SIDE_PX, height: MAX_OUTPUT_SIDE_PX, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer({ resolveWithObject: true });
    } catch (error) {
      const message = (error as Error).message || '';
      if (/pixel limit/i.test(message)) {
        throw new BadRequestException('La imagen es demasiado grande (máximo 50 megapíxeles)');
      }
      throw new BadRequestException('La imagen está dañada o no es compatible');
    }

    return {
      data: output.data,
      mime: 'image/webp',
      width: output.info.width,
      height: output.info.height,
      sizeBytes: output.data.length,
      sha256: createHash('sha256').update(output.data).digest('hex'),
    };
  }
}
