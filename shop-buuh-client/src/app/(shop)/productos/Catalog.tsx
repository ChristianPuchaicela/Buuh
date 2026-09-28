'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiJson } from '@/lib/api';
import ErrorState from '@/components/ErrorState';
import { CATALOG_FILTERS, CATALOG_PAGE_SIZE, catalogHref } from '@/lib/catalog-params';
import type { PaginatedProducts } from '@/types/product';

interface CatalogProps {
  genderParam: string | null;
  page: number;
  /** Datos generados en el servidor; null si el backend no respondió (spec 015). */
  initial: PaginatedProducts | null;
}

/**
 * Catálogo (parte interactiva). El filtro y la página viven en la URL y cada
 * cambio es un enlace real: el servidor genera la página nueva (spec 015).
 * Si el servidor no pudo cargar los datos, se intenta desde el navegador.
 */
export default function Catalog({ genderParam, page, initial }: CatalogProps) {
  const [data, setData] = useState<PaginatedProducts | null>(initial);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(initial ? 'ready' : 'loading');
  const [reloadKey, setReloadKey] = useState(0);
  const gender = CATALOG_FILTERS.find((f) => f.param === genderParam)?.gender ?? null;

  useEffect(() => {
    if (initial && reloadKey === 0) return; // ya vino del servidor
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), limit: String(CATALOG_PAGE_SIZE) });
    if (gender) params.set('gender', gender);
    apiJson<PaginatedProducts>(`/productos?${params.toString()}`)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setStatus('ready');
      })
      .catch((err) => {
        console.error('Error cargando catálogo:', err);
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [initial, gender, page, reloadKey]);

  const retry = () => {
    setStatus('loading');
    setReloadKey((k) => k + 1);
  };

  const products = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const pageLinkClass =
    'flex items-center gap-2 font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-black hover:text-neutral-500 transition-colors';
  const disabledClass = 'flex items-center gap-2 font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-300';

  return (
    <div className="bg-white">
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

            {/* --- SELECTOR DE FILTROS (enlaces: se pueden compartir) --- */}
            <nav aria-label="Filtrar por categoría" className="flex gap-8 mt-8 border-b border-neutral-100 pb-2">
              {CATALOG_FILTERS.map((cat) => {
                const active = genderParam === cat.param;
                return (
                  <Link
                    key={cat.label}
                    href={catalogHref(cat.param)}
                    scroll={false}
                    aria-current={active ? 'page' : undefined}
                    className={`relative font-roboto text-[10px] font-black uppercase tracking-[0.2em] transition-colors ${
                      active ? 'text-brand' : 'text-neutral-500 hover:text-neutral-700'
                    }`}
                  >
                    {cat.label}
                    {active && <motion.div layoutId="activeFilter" className="absolute -bottom-[9px] left-0 w-full h-[2px] bg-brand" />}
                  </Link>
                );
              })}
            </nav>
          </div>

          <p className="font-roboto text-[10px] text-neutral-500 uppercase tracking-[0.2em] max-w-[200px] text-right leading-loose">
            {total} {total === 1 ? 'pieza' : 'piezas'} <br /> seleccionadas para ti.
          </p>
        </div>

        {/* --- GRID DE PRODUCTOS --- */}
        {status === 'loading' ? (
          <div role="status" aria-label="Cargando catálogo" className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="aspect-[3/4] bg-neutral-50 animate-pulse rounded-sm" />
            ))}
          </div>
        ) : status === 'error' ? (
          <ErrorState message="No pudimos cargar el catálogo." onRetry={retry} />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12"
          >
            {products.length > 0 ? (
              products.map((product) => <ProductCard key={product.id} product={product} />)
            ) : (
              <div className="col-span-full py-40 text-center border border-dashed border-neutral-100 rounded-2xl">
                <p className="font-roboto text-xs text-neutral-500 uppercase tracking-widest">
                  No encontramos piezas en esta categoría por ahora.
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* --- PAGINACIÓN (enlaces reales: Google la sigue) --- */}
        {status === 'ready' && totalPages > 1 && (
          <nav aria-label="Paginación" className="flex items-center justify-center gap-8 mt-20">
            {page > 1 ? (
              <Link href={catalogHref(genderParam, page - 1)} rel="prev" className={pageLinkClass}>
                <ChevronLeft size={14} aria-hidden="true" /> Anterior
              </Link>
            ) : (
              <span className={disabledClass} aria-hidden="true">
                <ChevronLeft size={14} /> Anterior
              </span>
            )}

            <p className="font-roboto text-[10px] text-neutral-500 uppercase tracking-[0.2em] tabular-nums">
              Página {page} de {totalPages}
            </p>

            {page < totalPages ? (
              <Link href={catalogHref(genderParam, page + 1)} rel="next" className={pageLinkClass}>
                Siguiente <ChevronRight size={14} aria-hidden="true" />
              </Link>
            ) : (
              <span className={disabledClass} aria-hidden="true">
                Siguiente <ChevronRight size={14} />
              </span>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
