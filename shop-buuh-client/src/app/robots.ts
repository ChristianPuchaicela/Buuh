import type { MetadataRoute } from 'next';
import { absoluteUrl, IS_INDEXABLE } from '@/lib/site';

// /robots.txt (spec 015). Sin dominio, fuera de producción o en un deploy de
// vista previa se bloquea todo. No es seguridad: /admin sigue protegido por el
// login y el rol; esto solo evita que se indexe.
export default function robots(): MetadataRoute.Robots {
  if (!IS_INDEXABLE) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/carrito', '/perfil', '/pedidos', '/login', '/registro'],
    },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
