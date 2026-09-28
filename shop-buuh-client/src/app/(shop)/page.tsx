import type { Metadata } from 'next';
import { getAllProducts } from '@/lib/server-api';
import HomeView from './HomeView';

// Portada generada en el servidor (spec 015): el HTML trae los destacados y
// sus enlaces. Se regenera como máximo cada 60 s.
export const revalidate = 60;

export const metadata: Metadata = {
  // `absolute`: la portada lleva el nombre de marca completo, sin la plantilla.
  title: { absolute: 'Buuh | Second Life — moda premium de segunda mano en Ecuador' },
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const result = await getAllProducts();
  return <HomeView initialProducts={result.status === 'ok' ? result.data : null} />;
}
