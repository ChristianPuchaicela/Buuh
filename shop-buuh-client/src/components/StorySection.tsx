'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { ArrowRight, Sparkles, RefreshCw, Scissors, ShieldCheck, Instagram } from 'lucide-react';

export default function StorySection() {
  return (
    <section id="historia" className="w-full bg-[#FAF9F6] text-neutral-900 py-20 md:py-28 px-6 md:px-12 border-t border-neutral-200/80 relative overflow-hidden">
      <div className="max-w-7xl mx-auto">

        {/* --- ENCABEZADO MINIMALISTA --- */}
        <div className="max-w-3xl mb-16 md:mb-20">
          {/* <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-200/70 text-neutral-700 font-roboto text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] mb-4"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-brand" />
            Nuestra Historia & Horizonte • Quito, Ecuador
          </motion.div> */}

          <motion.h2
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="font-oswald text-4xl sm:text-5xl md:text-6xl uppercase tracking-tight text-black leading-[0.95]"
          >
            De Rescatar Piezas <br />
            <span className="text-neutral-500">a Crear Nuestra Marca Propia.</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="font-roboto text-sm md:text-base text-neutral-600 mt-6 leading-relaxed font-light"
          >
            Cada prenda de <strong className="text-black font-semibold">Second Life</strong> nos enseñó qué hace que la ropa dure décadas.
            Hoy trasladamos ese aprendizaje a la creación de nuestras propias colecciones de diseño de autor hechas en Ecuador.
          </motion.p>
        </div>

        {/* --- GRID PRINCIPAL: FOTO EDITORIAL + 2 ETAPAS CLAVE --- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch mb-16">

          {/* IMAGEN EDITORIAL (5 Columnas) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-neutral-200 shadow-lg min-h-[380px] lg:min-h-full group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/story-brand.jpg"
              alt="Taller de diseño y prendas seleccionadas Buuh en Quito"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white">
              <span className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-[9px] uppercase tracking-widest font-roboto font-bold">
                Atelier Buuh • Quito
              </span>
              <p className="font-oswald text-xl sm:text-2xl uppercase mt-2 leading-tight">
                «La ropa con propósito no caduca; evoluciona.»
              </p>
            </div>
          </motion.div>

          {/* LAS DOS ETAPAS (7 Columnas) */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">

            {/* ETAPA 1: EL PRESENTE */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="bg-white p-7 sm:p-9 rounded-2xl border border-neutral-200 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 font-roboto text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1 bg-neutral-100 text-neutral-800 rounded-full">
                  <RefreshCw size={12} className="text-neutral-600" />
                  01 • El Presente
                </span>
                <span className="font-oswald text-xs uppercase tracking-widest text-neutral-600 font-bold">
                  Curaduría Activa
                </span>
              </div>

              <h3 className="font-oswald text-2xl sm:text-3xl uppercase tracking-tight text-black mb-3">
                Second Life: Moda Circular Exclusiva
              </h3>

              <p className="font-roboto text-sm text-neutral-600 leading-relaxed font-light mb-6">
                Rescatamos prendas en buen estado en Quito. Seleccionamos cada pieza 1 a 1 por la calidad de sus tejidos, cortes con carácter y siluetas atemporales.
              </p>

              <div className="flex flex-wrap gap-2 text-[10px] font-roboto font-bold uppercase tracking-wider text-neutral-600">
                <span className="bg-neutral-100 px-3 py-1.5 rounded-lg border border-neutral-200">Prendas Únicas</span>
                <span className="bg-neutral-100 px-3 py-1.5 rounded-lg border border-neutral-200">Cero Desperdicio</span>
                <span className="bg-neutral-100 px-3 py-1.5 rounded-lg border border-neutral-200">Inspección 1 a 1</span>
              </div>
            </motion.div>

            {/* ETAPA 2: EL DESTINO */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="bg-white p-7 sm:p-9 rounded-2xl border-2 border-neutral-900 shadow-sm hover:shadow-md transition-shadow relative"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 font-roboto text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1 bg-brand text-white rounded-full">
                  <Sparkles size={12} />
                  02 • El Destino
                </span>
                <span className="font-oswald text-xs uppercase tracking-widest text-brand font-bold">
                  En Desarrollo
                </span>
              </div>

              <h3 className="font-oswald text-2xl sm:text-3xl uppercase tracking-tight text-black mb-3">
                Nuestra Marca Propia
              </h3>

              <p className="font-roboto text-sm text-neutral-600 leading-relaxed font-light mb-6">
                Diseñamos nuestras propias colecciones con siluetas minimalistas contemporáneas, telas prémium de alto gramaje y confección ética realizada íntegramente en talleres locales.
              </p>

              <div className="flex flex-wrap gap-2 text-[10px] font-roboto font-bold uppercase tracking-wider text-neutral-800">
                <span className="bg-neutral-100 px-3 py-1.5 rounded-lg border border-neutral-300">Diseño de Autor</span>
                <span className="bg-neutral-100 px-3 py-1.5 rounded-lg border border-neutral-300">Confección en Ecuador</span>
                <span className="bg-neutral-100 px-3 py-1.5 rounded-lg border border-neutral-300">Ediciones Limitadas</span>
              </div>
            </motion.div>

          </div>
        </div>

        {/* --- 3 PILARES CONCISOS (SIN TEXTO DE RELLENO) --- */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-16">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="bg-white p-6 rounded-xl border border-neutral-200/80 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center flex-shrink-0 text-neutral-900">
              <RefreshCw size={22} />
            </div>
            <div>
              <h4 className="font-oswald text-base uppercase font-bold text-black">Economía Circular</h4>
              <p className="font-roboto text-xs text-neutral-500 mt-0.5">Extendemos la vida útil textil en Ecuador</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="bg-white p-6 rounded-xl border border-neutral-200/80 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center flex-shrink-0 text-brand">
              <Scissors size={22} />
            </div>
            <div>
              <h4 className="font-oswald text-base uppercase font-bold text-black">Manos Ecuatorianas</h4>
              <p className="font-roboto text-xs text-neutral-500 mt-0.5">Producción ética y empleo local con salarios justos</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="bg-white p-6 rounded-xl border border-neutral-200/80 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center flex-shrink-0 text-neutral-900">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h4 className="font-oswald text-base uppercase font-bold text-black">Atemporalidad</h4>
              <p className="font-roboto text-xs text-neutral-500 mt-0.5">Ropa hecha para durar años, no temporadas</p>
            </div>
          </motion.div>
        </div>

        {/* --- BARRA DE ACCIÓN Y REDES --- */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-10 border-t border-neutral-200"
        >
          <p className="font-roboto text-xs uppercase tracking-widest text-neutral-500 text-center sm:text-left">
            Acompáñanos en la evolución de Buuh hacia nuestra marca propia.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/productos"
              className="inline-flex items-center gap-2 bg-black text-white px-7 py-3.5 rounded-lg font-roboto text-xs font-bold uppercase tracking-widest hover:bg-neutral-800 transition shadow-sm group"
            >
              Ver Catálogo
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </Link>

            <Link
              href="/vender"
              className="inline-flex items-center gap-2 bg-white text-black border border-neutral-300 px-6 py-3.5 rounded-lg font-roboto text-xs font-bold uppercase tracking-widest hover:bg-neutral-50 transition"
            >
              Vender mi Ropa
            </Link>

            <a
              href="https://www.instagram.com/shop.buuh/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram de Buuh"
              className="inline-flex items-center gap-2 text-neutral-600 hover:text-black p-3 rounded-lg hover:bg-neutral-100 transition font-roboto text-xs font-bold uppercase tracking-wider"
            >
              <Instagram size={18} />
              <span className="hidden sm:inline">Instagram</span>
            </a>
          </div>
        </motion.div>

      </div>
    </section>
  );
}
