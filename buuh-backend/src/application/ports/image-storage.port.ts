/**
 * Puerto de almacenamiento de imágenes de producto (spec 013). Hoy lo
 * implementa Postgres; si el volumen crece, otro adaptador (Cloudinary, R2)
 * puede reemplazarlo sin tocar los casos de uso ni el frontend.
 */
export const IMAGE_STORAGE = Symbol('IMAGE_STORAGE');

export interface NewStoredImage {
  data: Buffer;
  mime: string;
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string;
  uploadedById: string | null;
}

export interface StoredImageContent {
  data: Buffer;
  mime: string;
  sha256: string;
}

export interface ImageOwnership {
  id: string;
  productId: string | null;
}

export interface ImageStorage {
  save(image: NewStoredImage): Promise<{ id: string }>;
  findContent(id: string): Promise<StoredImageContent | null>;
  /** Dueño actual de cada id encontrado (los que no existen no aparecen). */
  findOwnership(ids: string[]): Promise<ImageOwnership[]>;
  /** Asocia las imágenes al producto. */
  assignToProduct(ids: string[], productId: string): Promise<void>;
  /** Borra las imágenes del producto que ya no están en keepIds. */
  deleteProductImagesExcept(productId: string, keepIds: string[]): Promise<void>;
}
