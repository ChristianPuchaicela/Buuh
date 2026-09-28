import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProduct } from '@/lib/server-api';
import { jsonLdString, productJsonLd, productMetadata } from '@/lib/seo';
import ProductDetail from './ProductDetail';

// Ficha de producto generada en el servidor (spec 015): el HTML ya trae
// nombre, precio y fotos para Google y las vistas previas de WhatsApp.
// Se regenera como máximo cada 60 s (D4).
// Ruta dinámica a propósito (sin generateStaticParams): así, si el backend no
// responde, se muestra error.tsx con status 500 (con ISR salía un "Internal
// Server Error" plano). Los datos del producto sí se cachean 60 s (D4).
export const revalidate = 60; // = REVALIDATE_SECONDS (Next exige un literal aquí)

type Props = { params: Promise<{ slug: string }> };


export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (result.status === 'ok') return productMetadata(result.data);
  if (result.status === 'not_found') return { title: 'Pieza no encontrada' };
  return { title: 'Catálogo' };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const result = await getProduct(slug);

  // Inexistente o inactivo → 404 de verdad (antes respondía 200 con "404" dibujado).
  if (result.status === 'not_found') notFound();
  // Backend caído → error.tsx (500, con "Reintentar"): Google reintenta en vez de desindexar.
  if (result.status === 'error') throw new Error(`No se pudo cargar el producto ${slug}`);

  const product = result.data;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(productJsonLd(product)) }} />
      <ProductDetail initialProduct={product} />
    </>
  );
}
