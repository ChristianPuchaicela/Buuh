'use client';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import ProductCard from './ProductCard';
import ErrorState from './ErrorState';
import type { Product } from '@/types/product';

export type LoadStatus = 'loading' | 'ready' | 'error';

interface FeaturedSectionProps {
  products: Product[];
  status: LoadStatus;
  onRetry: () => void;
}

export default function FeaturedSection({ products, status, onRetry }: FeaturedSectionProps) {
  return (
    <section className="w-full px-6 py-20 md:px-12 md:py-24 bg-white">
      
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row justify-between items-end mb-12 gap-4">
        <div>
            <motion.h2 
                className="font-oswald text-4xl md:text-5xl uppercase text-black mb-2"
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
            >
                Latest Drops
            </motion.h2>
            <motion.div 
                className="h-[1px] w-24 bg-black"
                initial={{ width: 0 }}
                whileInView={{ width: 96 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2, duration: 0.8 }}
            />
        </div>
        
        <p className="font-roboto text-[10px] md:text-xs text-neutral-500 tracking-[0.2em] uppercase max-w-xs text-right leading-loose">
            Curaduría semanal de piezas únicas. <br/> Una vez vendidas, no vuelven.
        </p>
      </div>

      {/* Grid de Productos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12">
        {/* Tres estados distintos: cargando, error y vacío (spec 010) */}
        {status === 'loading' ? (
          [1, 2, 3, 4].map((n) => (
            <div key={n} className="aspect-[3/4] bg-neutral-100 animate-pulse rounded-sm" aria-hidden="true" />
          ))
        ) : status === 'error' ? (
          <ErrorState message="No pudimos cargar las últimas piezas." onRetry={onRetry} />
        ) : products.length > 0 ? (
          products.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))
        ) : (
          <div className="col-span-full py-20 border border-dashed border-neutral-200 rounded-xl flex items-center justify-center">
             <p className="font-roboto text-xs text-neutral-500 uppercase tracking-widest">Pronto publicaremos nuevas piezas.</p>
          </div>
        )}
      </div>

      {/* Botón Ver Todo mejorado con Link */}
      <div className="w-full flex justify-center mt-20">
        <Link 
            href="/productos" 
            className="group relative px-10 py-4 overflow-hidden bg-transparent border border-neutral-200 hover:border-black transition-colors duration-300"
        >
            <span className="relative z-10 font-roboto text-[10px] font-bold tracking-[0.3em] uppercase group-hover:text-white transition-colors duration-300 text-black">
                Ver Catálogo Completo
            </span>
            {/* Fondo negro que sube en el hover */}
            <div className="absolute inset-0 h-full w-full bg-black translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-in-out" />
        </Link>
        </div>

      {/* CTA Vender Ropa - WhatsApp Link Real */}
      <motion.section 
        className="mt-32 bg-neutral-950 text-white rounded-3xl p-10 md:p-20 flex flex-col md:flex-row items-center justify-between gap-12 border border-neutral-800"
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
      >
        <div className="flex-1">
          <h3 className="font-oswald text-4xl md:text-5xl uppercase mb-6 tracking-tighter leading-none">
            ¿Tienes Ropa <br className="hidden md:block"/> para Vender?
          </h3>
          <p className="font-roboto text-neutral-400 text-sm md:text-base leading-relaxed mb-8 max-w-lg">
            En Buuh compramos prendas de segunda mano en excelente estado. Obtén dinero por tu ropa y ayuda al planeta.
          </p>
          <div className="flex flex-wrap gap-4">
             <span className="bg-neutral-900 border border-neutral-800 px-4 py-2 rounded-full font-roboto text-[9px] uppercase tracking-widest text-neutral-300"><span aria-hidden="true">✓ </span>Proceso rápido</span>
             <span className="bg-neutral-900 border border-neutral-800 px-4 py-2 rounded-full font-roboto text-[9px] uppercase tracking-widest text-neutral-300"><span aria-hidden="true">✓ </span>Pagos justos</span>
          </div>
        </div>
        
        <a 
          href="https://wa.me/+593993447232"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-4 bg-white text-black px-10 py-5 font-black uppercase text-xs tracking-[0.2em] hover:bg-neutral-100 transition-all whitespace-nowrap rounded-2xl group shadow-2xl shadow-white/5"
        >
          <MessageSquare size={18} className="group-hover:rotate-12 transition-transform" />
          Enviar WhatsApp
        </a>
      </motion.section>
    </section>
  );
}