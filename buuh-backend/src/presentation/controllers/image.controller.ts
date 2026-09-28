import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Request,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../infrastructure/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { UserRole } from '../../domain/enums/app-enums';
import { UploadProductImageUseCase } from '../../application/use-cases/upload-product-image.use-case';
import { IMAGE_STORAGE } from '../../application/ports/image-storage.port';
import type { ImageStorage } from '../../application/ports/image-storage.port';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Imágenes de producto guardadas en Postgres (spec 013). */
@Controller(['imagenes', 'images'])
export class ImageController {
  constructor(
    private readonly uploadUseCase: UploadProductImageUseCase,
    @Inject(IMAGE_STORAGE) private readonly storage: ImageStorage,
  ) {}

  // Solo admin. Multer rechaza con 413 los archivos de más de 8 MB antes de
  // leerlos completos; el contenido real se valida en ImageProcessorService.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  async upload(@Request() req, @UploadedFile() file: Express.Multer.File | undefined) {
    return this.uploadUseCase.execute(file, req.user.id);
  }

  // Público: fotos del catálogo. Sin throttle (un catálogo pide muchas a la
  // vez) y con caché inmutable: el contenido de un id nunca cambia.
  @SkipThrottle()
  @Get(':id')
  async serve(@Param('id') id: string, @Request() req, @Res() res: Response) {
    // id mal formado → 404 igual que uno inexistente (no revela nada).
    if (!UUID.test(id)) throw new NotFoundException();
    const image = await this.storage.findContent(id.toLowerCase());
    if (!image) throw new NotFoundException();

    const etag = `"${image.sha256}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // helmet pone same-origin por defecto: la tienda (otro origen) no podría
    // mostrar la imagen.
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    if (req.headers['if-none-match'] === etag) {
      res.status(HttpStatus.NOT_MODIFIED).end();
      return;
    }
    res.setHeader('Content-Type', image.mime);
    res.setHeader('Content-Length', image.data.length);
    res.status(HttpStatus.OK).end(image.data);
  }
}
