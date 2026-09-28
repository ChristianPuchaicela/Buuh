import { imageSrc } from '@/lib/image-src';

// URLs y reglas de indexación del sitio (spec 015).

/** URL pública del sitio, sin barra final. El dominio aún no está definido (D1). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3002').replace(/\/+$/, '');

export const SITE_NAME = 'Buuh';

/** Imagen por defecto al compartir (D2): 1200×630, hecha a partir de story-brand.jpg. */
export const DEFAULT_OG_IMAGE = { url: '/og/buuh-default.jpg', width: 1200, height: 630, alt: 'Buuh — Second Life' };

/**
 * Solo se indexa un build de producción con dominio configurado que no sea un
 * deploy de vista previa. Hoy, sin dominio, nada se indexa.
 */
export const IS_INDEXABLE =
  process.env.NODE_ENV === 'production' &&
  !!process.env.NEXT_PUBLIC_SITE_URL &&
  process.env.VERCEL_ENV !== 'preview';

/** Metadata `robots` para páginas privadas (carrito, perfil, pedidos, admin...). */
export const NO_INDEX = { index: false, follow: false } as const;

/** URL absoluta de una ruta del sitio. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * URL absoluta de una foto de producto, para Open Graph y JSON-LD: las subidas
 * (/imagenes/...) salen del API; las externas quedan tal cual.
 */
export function absoluteImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const src = imageSrc(url, '');
  if (!src) return null;
  return /^https?:\/\//.test(src) ? src : absoluteUrl(src);
}
