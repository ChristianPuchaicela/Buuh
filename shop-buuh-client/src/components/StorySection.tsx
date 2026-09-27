'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Sparkles, ArrowRight, Instagram, Compass, ShieldCheck } from 'lucide-react';

export default function StorySection() {
  return (
    <section id="historia" className="w-full bg-neutral-950 text-white py-24 md:py-36 px-6 md:px-12 border-t border-neutral-900 relative overflow-hidden">
      {/* Glow ambiental sutil */}
      <div 
        className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand/10 rounded-full blur-[140px] pointer-events-none" 
        aria-hidden="true" 
      />
      <div 
        className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-white/[0.02] rounded-full blur-[120px] pointer-events-none" 
        aria-hidden="true" 
      />

      <div className="max-w-7xl mx-auto relative z-10">
        
        {/* --- HEADER EDITORIAL --- */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-20 gap-8 border-b border-neutral-800 pb-12">
          <div>
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="flex items-center gap-3 mb-4"
            >
              <span className="w-2 h-2 rounded-full bg-brand animate-pulse" />
              <span className="font-roboto text-[10px] md:text-xs tracking-[0.35em] text-neutral-400 uppercase font-bold">
                Manifiesto & Horizonte • Quito, Ecuador
              </span>
            </motion.div>

            <motion.h2 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="font-oswald text-4xl sm:text-6xl md:text-7xl uppercase tracking-tight text-white leading-[0.95]"
            >
              De la Curaduría Vintage <br />
              <span className="text-neutral-500">a Nuestra Marca Propia.</span>
            </motion.h2>
          </div>

          <motion.div 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="max-w-md text-left md:text-right"
          >
            <p className="font-oswald text-xl md:text-2xl uppercase tracking-wide text-neutral-300 italic mb-2">
              «La ropa no muere, solo cambia de alma.»
            </p>
            <p className="font-roboto text-xs text-neutral-500 tracking-wider uppercase">
              Economía circular con estándar internacional de diseño.
            </p>
          </motion.div>
        </div>

        {/* --- LOS DOS CAPÍTULOS (HISTORIA & VISIÓN) --- */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 mb-24">
          
          {/* CAPÍTULO 01: EL ORIGEN */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="bg-neutral-900/60 border border-neutral-800 p-8 md:p-12 rounded-2xl flex flex-col justify-between hover:border-neutral-700 transition-colors relative group"
          >
            <div>
              <div className="flex items-center justify-between mb-8">
                <span className="font-roboto text-[10px] font-black uppercase tracking-[0.3em] px-3 py-1 bg-neutral-800 text-neutral-300 rounded-full">
                  Capítulo 01 • El Origen
                </span>
                <span className="font-oswald text-neutral-600 text-3xl font-bold group-hover:text-neutral-400 transition-colors">
                  01
                </span>
              </div>

              <h3 className="font-oswald text-2xl md:text-3xl uppercase tracking-tight text-white mb-6">
                Second Life: Rescatar la Historia en Quito
              </h3>

              <div className="space-y-4 font-roboto text-sm text-neutral-400 leading-relaxed font-light">
                <p>
                  <strong className="text-white font-medium">Buuh</strong> nació en Quito no como una simple tienda, sino como una respuesta consciente frente a la saturación del <em className="text-neutral-300 not-italic">fast fashion</em>. Nos negamos a aceptar que las prendas sean desechables.
                </p>
                <p>
                  Así creamos <strong className="text-white font-medium">Second Life</strong>: una curaduría obsesiva de piezas vintage y pre-loved de alta gama. Cada prenda que llega a nuestras manos es inspeccionada, desinfectada y seleccionada por su silueta, su resistencia y su carácter único.
                </p>
                <p>
                  Creemos que el verdadero lujo urbano es vestir una prenda irrepetible, con historia propia y sin impacto ambiental innecesario.
                </p>
              </div>
            </div>

            <div className="pt-8 mt-8 border-t border-neutral-800/80 flex flex-wrap gap-4 text-[10px] font-roboto uppercase tracking-widest text-neutral-500">
              <span className="flex items-center gap-1.5 text-neutral-400">
                <ShieldCheck size={14} className="text-brand" /> Curaduría 1 a 1
              </span>
              <span>•</span>
              <span>Prendas Irrepetibles</span>
              <span>•</span>
              <span>Moda Circular en Ecuador</span>
            </div>
          </motion.div>

          {/* CAPÍTULO 02: EL HORIZONTE */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="bg-neutral-900/60 border border-neutral-800 p-8 md:p-12 rounded-2xl flex flex-col justify-between hover:border-brand/50 transition-colors relative group"
          >
            <div>
              <div className="flex items-center justify-between mb-8">
                <span className="font-roboto text-[10px] font-black uppercase tracking-[0.3em] px-3 py-1 bg-brand/20 text-white border border-brand/40 rounded-full">
                  Capítulo 02 • El Destino
                </span>
                <span className="font-oswald text-neutral-600 text-3xl font-bold group-hover:text-brand transition-colors">
                  02
                </span>
              </div>

              <h3 className="font-oswald text-2xl md:text-3xl uppercase tracking-tight text-white mb-6">
                El Gran Objetivo: Nuestra Marca Propia
              </h3>

              <div className="space-y-4 font-roboto text-sm text-neutral-400 leading-relaxed font-light">
                <p>
                  La curaduría de <em className="text-neutral-300 not-italic">Second Life</em> ha sido nuestra mejor escuela. Al estudiar de cerca cientos de prendas de décadas pasadas, aprendimos exactamente qué hace que una pieza dure 20 años: los gramajes pesados, las costuras reforzadas y los cortes con propósito.
                </p>
                <p>
                  Ese aprendizaje tiene un destino claro: <strong className="text-white font-medium">la creación de nuestra propia marca de ropa</strong>. Estamos trabajando en el desarrollo de nuestras propias colecciones de autor: cortes streetwear minimalistas, telas prémium y producción ética hecha íntegramente en Ecuador.
                </p>
                <p>
                  Queremos demostrar que desde nuestro país podemos concebir ropa que compita con los más altos estándares globales del diseño contemporáneo.
                </p>
              </div>
            </div>

            <div className="pt-8 mt-8 border-t border-neutral-800/80 flex flex-wrap gap-4 text-[10px] font-roboto uppercase tracking-widest text-neutral-500">
              <span className="flex items-center gap-1.5 text-neutral-400">
                <Sparkles size={14} className="text-brand" /> Diseño de Autor
              </span>
              <span>•</span>
              <span>Confección Textil Local</span>
              <span>•</span>
              <span>Streetwear Ecuatoriano</span>
            </div>
          </motion.div>

        </div>

        {/* --- PILARES DE LA TRANSICIÓN --- */}
        <div className="mb-20">
          <div className="text-center mb-12">
            <p className="font-roboto text-[10px] uppercase tracking-[0.3em] text-neutral-400 font-bold mb-2">
              Nuestra Filosofía
            </p>
            <h3 className="font-oswald text-3xl md:text-4xl uppercase text-white tracking-tight">
              Los Tres Pilares de Buuh
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="p-8 border border-neutral-800/80 bg-black/40 rounded-xl hover:border-neutral-700 transition"
            >
              <div className="w-12 h-12 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center mb-6">
                <Compass size={22} className="text-neutral-300" />
              </div>
              <h4 className="font-oswald text-xl uppercase mb-3 text-white">01. Archivo & Estudio</h4>
              <p className="font-roboto text-xs text-neutral-400 leading-relaxed font-light">
                Rescatamos siluetas icónicas de los 80s, 90s y 2000s. Estudiamos su construcción textil para extraer la esencia del buen vestir.
              </p>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="p-8 border border-neutral-800/80 bg-black/40 rounded-xl hover:border-neutral-700 transition"
            >
              <div className="w-12 h-12 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center mb-6">
                <ShieldCheck size={22} className="text-brand" />
              </div>
              <h4 className="font-oswald text-xl uppercase mb-3 text-white">02. Talento Local</h4>
              <p className="font-roboto text-xs text-neutral-400 leading-relaxed font-light">
                Creemos en los talleres, artesanos y costureros de Ecuador. Nuestra marca propia se producirá con salarios justos y manos ecuatorianas.
              </p>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="p-8 border border-neutral-800/80 bg-black/40 rounded-xl hover:border-neutral-700 transition"
            >
              <div className="w-12 h-12 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center mb-6">
                <Sparkles size={22} className="text-neutral-300" />
              </div>
              <h4 className="font-oswald text-xl uppercase mb-3 text-white">03. Atemporalidad</h4>
              <p className="font-roboto text-xs text-neutral-400 leading-relaxed font-light">
                Ni en Second Life ni en nuestra futura marca seguimos microtendencias efímeras. Creamos y curamos piezas hechas para resistir el tiempo.
              </p>
            </motion.div>
          </div>
        </div>

        {/* --- BANNER INTERACTIVO / CTA --- */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="border border-neutral-800 bg-gradient-to-b from-neutral-900/80 to-black p-8 md:p-12 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left"
        >
          <div>
            <h4 className="font-oswald text-2xl md:text-3xl uppercase tracking-tight text-white mb-2">
              Sé parte del proceso desde el día uno
            </h4>
            <p className="font-roboto text-xs md:text-sm text-neutral-400 max-w-xl font-light">
              Explora las piezas curadas de hoy y síguenos en redes para ver los avances, bocetos y primeros prototipos de nuestra marca propia.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 justify-center">
            <Link 
              href="/products" 
              className="inline-flex items-center gap-2 bg-white text-black px-7 py-3.5 font-roboto text-[11px] font-black uppercase tracking-[0.2em] rounded-sm hover:bg-neutral-200 transition-all group"
            >
              Ver Catálogo <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </Link>

            <a 
              href="https://www.instagram.com/shop.buuh/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 border border-neutral-700 text-white px-7 py-3.5 font-roboto text-[11px] font-black uppercase tracking-[0.2em] rounded-sm hover:border-white transition-all"
            >
              <Instagram size={14} /> @shop.buuh
            </a>
          </div>
        </motion.div>

      </div>
    </section>
  );
}
