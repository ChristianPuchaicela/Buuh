import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Página no encontrada', // la plantilla del layout agrega "| Buuh"
};

// 404 de la app (spec 010): responde con status 404 y mantiene la navegación.
export default function NotFound() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar />
      <main id="contenido" tabIndex={-1} className="flex-grow flex flex-col outline-none">
      <div className="flex flex-col items-center justify-center flex-grow gap-6 px-6 pt-24 pb-16 text-center">
        <p className="font-oswald text-7xl text-black">404</p>
        <h1 className="font-oswald text-3xl uppercase text-black">Esta página no existe</h1>
        <p className="font-roboto text-sm text-neutral-600 max-w-md">
          Puede que el enlace esté mal escrito o que la pieza ya haya encontrado un nuevo hogar.
        </p>
        <div className="flex flex-wrap gap-4 justify-center">
          <Link
            href="/productos"
            className="bg-black text-white px-8 py-3 font-roboto text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-neutral-800 transition-colors"
          >
            Ver catálogo
          </Link>
          <Link
            href="/"
            className="border border-black px-8 py-3 font-roboto text-[11px] font-bold uppercase tracking-[0.2em] text-black hover:bg-black hover:text-white transition-colors"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
      </main>
      <Footer />
    </div>
  );
}
