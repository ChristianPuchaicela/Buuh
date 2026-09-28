import { cache } from 'react';
import type { PaginatedProducts, Product } from '@/types/product';

// Peticiones al API desde el servidor de Next.js (spec 015). Solo lecturas
// públicas: nunca se manda el token del usuario.
//
// Dentro de Docker el servidor no puede usar http://localhost:3000 (sería el
// propio contenedor): usa API_INTERNAL_URL (http://backend:3000). Esa variable
// no lleva NEXT_PUBLIC_, así que no llega al navegador.
const SERVER_API_URL = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

/** Segundos que se reutiliza una respuesta antes de volver a pedirla (D4). */
export const REVALIDATE_SECONDS = 60;

export type ServerResult<T> = { status: 'ok'; data: T } | { status: 'not_found' } | { status: 'error' };

async function serverGet<T>(path: string, revalidate = REVALIDATE_SECONDS): Promise<ServerResult<T>> {
  try {
    const res = await fetch(`${SERVER_API_URL}${path}`, { next: { revalidate } });
    if (res.status === 404) return { status: 'not_found' };
    if (!res.ok) return { status: 'error' };
    return { status: 'ok', data: (await res.json()) as T };
  } catch {
    return { status: 'error' };
  }
}

/** Producto por slug. `cache` evita pedirlo dos veces (metadata + página). */
export const getProduct = cache((slug: string) => serverGet<Product>(`/productos/${encodeURIComponent(slug)}`));

export function getProductsPage(page: number, limit: number, gender?: string) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (gender) params.set('gender', gender);
  return serverGet<PaginatedProducts>(`/productos?${params.toString()}`);
}

/** Catálogo completo de productos activos (portada y sitemap). */
export function getAllProducts(revalidate?: number) {
  return serverGet<Product[]>('/productos', revalidate);
}
