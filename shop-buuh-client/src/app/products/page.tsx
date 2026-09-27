'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ProductCard from '@/components/ProductCard';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '@/lib/api';

const PAGE_SIZE = 12;

export default function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [genderFilter, setGenderFilter] = useState(""); // "" | "MASCULINO" | "FEMENINO" | "UNISEX"
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Volver a la página 1 cada vez que cambia el filtro
  useEffect(() => {
    setPage(1);
  }, [genderFilter]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (genderFilter) params.set('gender', genderFilter);

    apiFetch(`/products?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        setProducts(data.data);
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error cargando catálogo:", err);
        setLoading(false);
      });
  }, [genderFilter, page]);

  const categories = [
    { label: "Todos", value: "" },
    { label: "Hombre", value: "MASCULINO" },
    { label: "Mujer", value: "FEMENINO" },
    { label: "Unisex", value: "UNISEX" },
  ];

  const goToPage = (next: number) => {
    if (next < 1 || next > totalPages || next === page) return;
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="bg-white min-h-screen">
      <Navbar />

      <section className="pt-32 pb-20 px-6 md:px-12">
        <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-8">
          <div>
            <motion.h1
              className="font-oswald text-5xl md:text-7xl uppercase text-black leading-none"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              Catálogo
            </motion.h1>

            {/* --- SELECTOR DE FILTROS --- */}
            <div className="flex gap-8 mt-8 border-b border-neutral-100 pb-2">
              {categories.map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => setGenderFilter(cat.value)}
                  className={`relative font-roboto text-[10px] font-black uppercase tracking-[0.2em] transition-colors ${
                    genderFilter === cat.value ? "text-brand" : "text-neutral-500 hover:text-neutral-700"
                  }`}
                >
                  {cat.label}
                  {genderFilter === cat.value && (
                    <motion.div
                      layoutId="activeFilter"
                      className="absolute -bottom-[9px] left-0 w-full h-[2px] bg-brand"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          <p className="font-roboto text-[10px] text-neutral-500 uppercase tracking-[0.2em] max-w-[200px] text-right leading-loose">
            {total} {total === 1 ? 'pieza única' : 'piezas únicas'} <br/> seleccionadas para ti.
          </p>
        </div>

        {/* --- GRID DE PRODUCTOS --- */}
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loader"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-2 md:grid-cols-4 gap-6"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="aspect-[3/4] bg-neutral-50 animate-pulse rounded-sm" />
              ))}
            </motion.div>
          ) : (
            <motion.div
              key={`grid-${page}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12"
            >
              {products.length > 0 ? (
                products.map((product: any) => (
                  <ProductCard key={product.id} product={product} />
                ))
              ) : (
                <div className="col-span-full py-40 text-center border border-dashed border-neutral-100 rounded-2xl">
                   <p className="font-roboto text-xs text-neutral-500 uppercase tracking-widest">
                     No encontramos piezas en esta categoría por ahora.
                   </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- PAGINACIÓN --- */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-center gap-8 mt-20">
            <button
              onClick={() => goToPage(page - 1)}
              disabled={page === 1}
              aria-label="Página anterior"
              className="flex items-center gap-2 font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-black disabled:text-neutral-300 disabled:cursor-not-allowed hover:text-neutral-500 transition-colors"
            >
              <ChevronLeft size={14} /> Anterior
            </button>

            <p className="font-roboto text-[10px] text-neutral-500 uppercase tracking-[0.2em] tabular-nums">
              Página {page} de {totalPages}
            </p>

            <button
              onClick={() => goToPage(page + 1)}
              disabled={page === totalPages}
              aria-label="Página siguiente"
              className="flex items-center gap-2 font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-black disabled:text-neutral-300 disabled:cursor-not-allowed hover:text-neutral-500 transition-colors"
            >
              Siguiente <ChevronRight size={14} />
            </button>
          </div>
        )}
      </section>

      <Footer />
    </main>
  );
}
