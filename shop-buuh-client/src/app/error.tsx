'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

// Límite de error de la app (spec 010): cualquier excepción no controlada en
// una página muestra esto en vez de una pantalla en blanco.
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar />
      <main id="contenido" tabIndex={-1} className="flex-grow flex flex-col outline-none">
      <div className="flex flex-col items-center justify-center flex-grow gap-6 px-6 pt-24 pb-16 text-center" role="alert">
        <h1 className="font-oswald text-4xl uppercase text-black">Algo salió mal</h1>
        <p className="font-roboto text-sm text-neutral-600 max-w-md">
          No pudimos mostrar esta página. Puedes intentarlo de nuevo o volver a la tienda.
        </p>
        <div className="flex flex-wrap gap-4 justify-center">
          <button
            type="button"
            onClick={reset}
            className="bg-black text-white px-8 py-3 font-roboto text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-neutral-800 transition-colors"
          >
            Reintentar
          </button>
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
