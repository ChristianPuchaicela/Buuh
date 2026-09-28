import type { MetadataRoute } from 'next';
import { getAllProducts } from '@/lib/server-api';
import { absoluteUrl } from '@/lib/site';
import { productPath } from '@/lib/seo';

// /sitemap.xml (spec 015): páginas públicas y productos activos con stock.
// Las piezas vendidas no se listan (D3). Se regenera cada 10 minutos.
export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/productos'), changeFrequency: 'daily', priority: 0.9 },
    { url: absoluteUrl('/vender'), changeFrequency: 'monthly', priority: 0.5 },
  ];

  const result = await getAllProducts(600);
  const products = result.status === 'ok' ? result.data.filter((p) => p.stock > 0) : [];

  return [
    ...pages,
    ...products.map((p) => ({ url: absoluteUrl(productPath(p.slug)), changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
