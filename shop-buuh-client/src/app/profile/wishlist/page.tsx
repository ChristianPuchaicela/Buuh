'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, Heart } from 'lucide-react';
import { useWishlistStore } from '@/store/wishlist.store';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ProductCard from '@/components/ProductCard';
import RequireAuth from '@/components/RequireAuth';

export default function WishlistPage() {
  return (
    <RequireAuth>
      <Wishlist />
    </RequireAuth>
  );
}

function Wishlist() {
  const { wishlist, isLoading, fetchWishlist } = useWishlistStore();

  // RequireAuth ya garantiza sesión hidratada: solo falta cargar la lista.
  useEffect(() => {
    fetchWishlist();
  }, [fetchWishlist]);

  return (
    <main className="min-h-screen bg-white flex flex-col justify-between">
      <Navbar />

      <section className="pt-32 pb-20 px-6 md:px-12 max-w-7xl mx-auto w-full flex-grow">
        {/* --- HEADER --- */}
        <div className="flex items-center gap-4 mb-12 border-b border-neutral-100 pb-8">
          <Link href="/profile" aria-label="Volver a mi cuenta" className="text-neutral-500 hover:text-black transition">
            <ArrowLeft size={24} strokeWidth={1} />
          </Link>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <span className="font-roboto text-[10px] font-black uppercase tracking-[0.3em] text-neutral-500 block mb-2">
              Mi Cuenta
            </span>
            <h1 className="font-oswald text-5xl md:text-6xl uppercase leading-none flex items-center gap-3">
              <Heart size={40} fill="currentColor" /> Wishlist
            </h1>
          </motion.div>
        </div>

        {/* --- CONTENIDO --- */}
        {isLoading ? (
          <div className="flex justify-center items-center py-20">
            <div className="w-8 h-8 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : wishlist.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12">
            {wishlist.map((item) => (
              <ProductCard key={item.id} product={item.product} />
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="py-20 border border-dashed border-neutral-200 rounded-xl flex flex-col items-center justify-center gap-6"
          >
            <Heart size={48} className="text-neutral-200" />
            <div className="text-center">
              <p className="font-roboto text-sm text-neutral-500 uppercase tracking-widest mb-4">
                Tu Wishlist está vacía
              </p>
              <p className="font-roboto text-xs text-neutral-500 mb-6 max-w-sm">
                Explora nuestra colección y añade tus piezas favoritas.
              </p>
              <Link
                href="/products"
                className="font-oswald text-sm uppercase border-b border-black hover:border-neutral-300 transition"
              >
                Ver Colección →
              </Link>
            </div>
          </motion.div>
        )}
      </section>

      <Footer />
    </main>
  );
}