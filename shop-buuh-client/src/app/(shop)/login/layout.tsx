import type { Metadata } from 'next';
import { NO_INDEX } from '@/lib/site';

// Página privada: fuera de Google (spec 015).
export const metadata: Metadata = { title: 'Iniciar sesión', robots: NO_INDEX };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
