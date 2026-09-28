import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { IMAGE_STORAGE } from '../ports/image-storage.port';
import type { ImageStorage } from '../ports/image-storage.port';

// Ruta de una imagen subida a Buuh: /imagenes/<uuid> (o el alias /images/).
const INTERNAL_IMAGE = /^\/(?:imagenes|images)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
// URLs externas de productos creados antes de la spec 013 (se conservan, D1).
const EXTERNAL_URL = /^https?:\/\//i;

/**
 * Reglas de asociación entre productos e imágenes subidas (spec 013):
 * - images_urls acepta rutas /imagenes/<id> y URLs externas ya existentes;
 * - una imagen solo puede usarla un producto (el suyo o una sin dueño);
 * - al actualizar, las imágenes propias que salen de la lista se borran.
 */
@Injectable()
export class ProductImagesService {
  constructor(@Inject(IMAGE_STORAGE) private readonly storage: ImageStorage) {}

  /** Ids de las imágenes internas de la lista; valida el formato de cada entrada. */
  extractIds(urls: string[] | undefined): string[] {
    const ids: string[] = [];
    for (const url of urls ?? []) {
      const match = INTERNAL_IMAGE.exec(url);
      if (match) ids.push(match[1].toLowerCase());
      else if (!EXTERNAL_URL.test(url)) {
        throw new BadRequestException(`Imagen inválida: "${url}"`);
      }
    }
    return [...new Set(ids)];
  }

  /** Lanza 400 si alguna imagen no existe o pertenece a otro producto. */
  async assertUsable(ids: string[], productId: string | null): Promise<void> {
    if (ids.length === 0) return;
    const owners = await this.storage.findOwnership(ids);
    const found = new Map(owners.map((o) => [o.id, o.productId]));
    for (const id of ids) {
      if (!found.has(id)) throw new BadRequestException(`La imagen ${id} no existe`);
      const owner = found.get(id);
      if (owner && owner !== productId) {
        throw new BadRequestException(`La imagen ${id} ya pertenece a otro producto`);
      }
    }
  }

  /** Deja al producto con exactamente estas imágenes internas. */
  async sync(productId: string, ids: string[]): Promise<void> {
    await this.storage.assignToProduct(ids, productId);
    await this.storage.deleteProductImagesExcept(productId, ids);
  }
}
