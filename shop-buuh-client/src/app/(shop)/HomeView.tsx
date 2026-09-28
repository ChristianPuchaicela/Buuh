'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import FeaturedSection, { type LoadStatus } from '@/components/FeaturedSection';
import StorySection from '@/components/StorySection';
import { apiJson } from '@/lib/api';
import type { Product } from '@/types/product';

/**
 * Portada (parte interactiva). Los destacados llegan generados en el servidor
 * para que el HTML tenga los productos y sus enlaces (spec 015); si el
 * servidor no pudo cargarlos, se piden desde el navegador como antes.
 */
export default function HomeView({ initialProducts }: { initialProducts: Product[] | null }) {
  const [products, setProducts] = useState<Product[]>(initialProducts ?? []);
  const [status, setStatus] = useState<LoadStatus>(initialProducts ? 'ready' : 'loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (initialProducts && reloadKey === 0) return; // ya vinieron del servidor
    let cancelled = false;
    apiJson<Product[]>(`/productos`)
      .then((data) => {
        if (cancelled) return;
        setProducts(data);
        setStatus('ready');
      })
      .catch((error) => {
        console.error('Error cargando productos:', error);
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [initialProducts, reloadKey]);

  const retry = () => {
    setStatus('loading');
    setReloadKey((k) => k + 1);
  };

  return (
    <div className="bg-white">

      {/* --- HERO SECTION --- */}
      <section className="relative h-screen w-full flex flex-col justify-center px-6 md:px-12 overflow-hidden pt-20">
        <div className="flex flex-col md:flex-row items-center justify-between relative z-10">

          {/* TEXTO IZQUIERDA */}
          <div className="text-center md:text-left mb-10 md:mb-0">
            <motion.h1
              className="font-oswald text-[18vw] md:text-[9vw] leading-[0.85] uppercase text-black"
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            >
              Second <br /> Life
            </motion.h1>
            <motion.p
              className="font-roboto text-xs md:text-sm tracking-[0.3em] mt-8 text-neutral-500 uppercase max-w-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
            >
              Moda premium con historia.<br />Lujo sostenible en Ecuador.
            </motion.p>
          </div>

          {/* IMAGEN/CARD DERECHA */}
          <motion.div
            className="relative w-full h-[40vh] md:w-[30vw] md:h-[60vh] bg-neutral-100 overflow-hidden rounded-sm"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1, delay: 0.5 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- migración a next/image fuera de esta spec */}
            <img
              src="https://plus.unsplash.com/premium_photo-1695575576052-7c271876b075?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"
              className="w-full h-full object-cover grayscale hover:grayscale-0 transition-all duration-700"
              alt="Model"
            />
            <div className="absolute bottom-0 left-0 bg-white px-4 py-2">
              <p className="font-roboto text-[9px] font-bold tracking-widest uppercase text-black">Colección 2025</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* --- SECCIONES ADICIONALES (FUERA DEL HERO) --- */}
      <div className="relative z-20 bg-white">
        <FeaturedSection products={products} status={status} onRetry={retry} />
        <StorySection />
      </div>

    </div>
  );
}
