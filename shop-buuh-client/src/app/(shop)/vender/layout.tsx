import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Vende tu ropa',
  description: 'Dale una segunda vida a tus prendas: vende tu ropa de marca con Buuh en Ecuador.',
  alternates: { canonical: '/vender' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
