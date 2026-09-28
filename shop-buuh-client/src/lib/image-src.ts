const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

// Imágenes subidas a Buuh (spec 013): el backend las guarda como /imagenes/<id>.
const INTERNAL_IMAGE = /^\/(?:imagenes|images)\//;

/**
 * URL lista para <img src>: resuelve las imágenes subidas a Buuh contra la URL
 * del API y deja tal cual las URLs externas de productos anteriores a la
 * spec 013. Sin imagen devuelve el respaldo.
 */
export function imageSrc(url: string | null | undefined, fallback = '/placeholder.jpg'): string {
  if (!url) return fallback;
  return INTERNAL_IMAGE.test(url) ? `${API_URL}${url}` : url;
}

export function isUploadedImage(url: string): boolean {
  return INTERNAL_IMAGE.test(url);
}
