import type { Metadata } from 'next';
import type { Product } from '@/types/product';
import { absoluteImageUrl, absoluteUrl, DEFAULT_OG_IMAGE, NO_INDEX, SITE_NAME } from '@/lib/site';

// Metadata y datos estructurados de producto (spec 015).

const GENDER_LABEL: Record<string, string> = { MASCULINO: 'hombre', FEMENINO: 'mujer', UNISEX: 'unisex' };

export const productPath = (slug: string) => `/productos/${slug}`;

/** "Chaqueta de cuero — Zara, talla M" (la plantilla del layout agrega "| Buuh"). */
export function productTitle(product: Product): string {
  return `${product.name} — ${product.brand}, talla ${product.size}`;
}

/** Descripción de ~155 caracteres: la del producto o una armada con sus datos. */
export function productDescription(product: Product): string {
  const price = `$${Number(product.price).toFixed(2)}`;
  const base = product.description?.trim().replace(/\s+/g, ' ');
  const text = base
    ? `${base} · ${price}`
    : `${product.name} de ${product.brand}, talla ${product.size}${product.gender ? `, ${GENDER_LABEL[product.gender] ?? ''}` : ''}. ${
        // Hoy casi todo es de segunda mano con 1 unidad; con marca propia habrá más stock.
        product.stock === 1 ? 'Pieza única de segunda mano' : 'De segunda mano'
      } por ${price}. Envíos a todo Ecuador.`;
  return text.length > 155 ? `${text.slice(0, 152).trimEnd()}…` : text;
}

export function productMetadata(product: Product): Metadata {
  const title = productTitle(product);
  const description = productDescription(product);
  const url = productPath(product.slug);
  const photo = absoluteImageUrl(product.images_urls?.[0]);
  const images = photo ? [{ url: photo, alt: product.name }] : [DEFAULT_OG_IMAGE];
  const soldOut = product.stock <= 0;

  return {
    title,
    description,
    alternates: { canonical: url },
    // D3: una pieza vendida sigue abriendo, pero Google deja de mostrarla. La
    // clave solo se pone si hace falta: `robots: undefined` anularía el valor
    // del layout (noindex mientras no haya dominio).
    ...(soldOut ? { robots: NO_INDEX } : {}),
    openGraph: { type: 'website', url, siteName: SITE_NAME, title, description, images, locale: 'es_EC' },
    twitter: { card: 'summary_large_image', title, description, images: images.map((i) => i.url) },
  };
}

/** JSON-LD `Product` para resultados enriquecidos de Google. */
export function productJsonLd(product: Product) {
  const images = (product.images_urls ?? []).map(absoluteImageUrl).filter((u): u is string => !!u);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.slug,
    ...(images.length ? { image: images } : {}),
    ...(product.description ? { description: product.description } : {}),
    brand: { '@type': 'Brand', name: product.brand },
    size: product.size,
    offers: {
      '@type': 'Offer',
      url: absoluteUrl(productPath(product.slug)),
      price: Number(product.price).toFixed(2),
      priceCurrency: 'USD',
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
      // Todo el catálogo actual es de segunda mano. Cuando exista la marca propia
      // (prendas nuevas) hará falta un campo de condición en el producto (spec 015, futuro).
      itemCondition: 'https://schema.org/UsedCondition',
    },
  };
}

/**
 * Serializa JSON-LD para un <script type="application/ld+json">: escapa `<`
 * para que una descripción con "</script>" no cierre la etiqueta.
 */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
