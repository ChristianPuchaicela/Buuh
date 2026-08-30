'use client';

import { motion } from 'framer-motion';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Camera, Send, DollarSign, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';

export default function SellPage() {
  
  // Animación escalonada para los pasos
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.3 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <main className="bg-white min-h-screen">
      <Navbar />

      {/* --- HERO SECTION --- */}
      <section className="pt-40 pb-20 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row gap-16 items-center">
          
          <div className="flex-1">
            <motion.span 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              className="font-roboto text-[10px] font-black uppercase tracking-[0.3em] text-neutral-600 mb-4 block"
            >
              Economía Circular
            </motion.span>
            <motion.h1 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="font-oswald text-6xl md:text-8xl uppercase leading-[0.9] tracking-tighter mb-8 text-black"
            >
              Vende tus <br/> Tesoros.
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="font-roboto text-sm text-neutral-600 max-w-md leading-relaxed"
            >
              Dale una segunda vida a las prendas que ya no usas. Nosotros nos encargamos de encontrarles un nuevo hogar mientras tú ganas dinero y ayudas al planeta.
            </motion.p>
          </div>

          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1 }}
            className="flex-1 w-full h-[50vh] bg-neutral-100 overflow-hidden relative rounded-sm"
          >
             <img 
                src="https://images.unsplash.com/photo-1549575810-b9b7abc51d9e?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D" 
                alt="Vender ropa"
                className="w-full h-full object-cover grayscale hover:grayscale-0 transition-all duration-1000"
             />
             <div className="absolute inset-0 border border-black/5 pointer-events-none" />
          </motion.div>

        </div>
      </section>

      {/* --- CÓMO FUNCIONA (STEPS) --- */}
      <section className="py-20 bg-neutral-50 px-6 md:px-12 border-y border-neutral-200">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-oswald text-4xl uppercase mb-16 text-center tracking-tight text-black">El Proceso</h2>
          
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-1 md:grid-cols-3 gap-12"
          >
            {/* Paso 1 */}
            <motion.div variants={itemVariants} className="flex flex-col items-center text-center gap-4 text-neutral-700">
              <div className="w-16 h-16 bg-white border border-neutral-200 flex items-center justify-center rounded-full mb-2">
                <Camera size={24} strokeWidth={1.5} />
              </div>
              <h3 className="font-oswald text-xl uppercase">1. Toma Fotos</h3>
              <p className="font-roboto text-xs text-neutral-500 leading-loose max-w-xs">
                Asegúrate de que haya buena luz. Fotografía la prenda completa, la etiqueta de la marca y cualquier detalle o imperfección.
              </p>
            </motion.div>

            {/* Paso 2 */}
            <motion.div variants={itemVariants} className="flex flex-col items-center text-center gap-4 text-neutral-700">
              <div className="w-16 h-16 bg-white border border-neutral-200 flex items-center justify-center rounded-full mb-2">
                <Send size={24} strokeWidth={1.5} />
              </div>
              <h3 className="font-oswald text-xl uppercase">2. Envíalas</h3>
              <p className="font-roboto text-xs text-neutral-500 leading-loose max-w-xs">
                Mándanos las fotos por WhatsApp. Nuestro equipo de curaduría evaluará las prendas y te hará una oferta en 24-48 horas.
              </p>
            </motion.div>

            {/* Paso 3 */}
            <motion.div variants={itemVariants} className="flex flex-col items-center text-center gap-4 text-neutral-700">
              <div className="w-16 h-16 bg-white border border-neutral-200 flex items-center justify-center rounded-full mb-2">
                <DollarSign size={24} strokeWidth={1.5} />
              </div>
              <h3 className="font-oswald text-xl uppercase">3. Recibe tu Pago</h3>
              <p className="font-roboto text-xs text-neutral-500 leading-loose max-w-xs">
                Si aceptas la oferta, nos envías la prenda (o la recogemos en Quito) y recibes tu transferencia inmediata.
              </p>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* --- QUÉ ACEPTAMOS --- */}
      <section className="py-24 px-6 md:px-12 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
          
          {/* SI ACEPTAMOS */}
          <div className="space-y-8">
            <h3 className="font-oswald text-2xl uppercase border-b border-black pb-4 text-black">Lo que buscamos</h3>
            <ul className="space-y-4">
              {[
                "Ropa (vintage o actual).",
                "Piezas vintage únicas (80s, 90s, 00s).",
                "Prendas en excelente estado (sin manchas ni roturas).",
                "Accesorios, bolsos y sneakers originales."
              ].map((item, i) => (
                <li key={i} className="flex gap-4 items-start font-roboto text-sm text-neutral-700">
                  <CheckCircle2 size={18} className="text-black shrink-0 mt-0.5" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* NO ACEPTAMOS */}
          <div className="space-y-8">
            <h3 className="font-oswald text-2xl uppercase border-b border-neutral-200 text-black pb-4">Lo que NO aceptamos</h3>
            <ul className="space-y-4">
              {[
                "Ropa interior o trajes de baño usados.",
                "Prendas con daños severos (manchas y roturas grandes).",
                "Prendas con olores fuertes o desgaste excesivo."
              ].map((item, i) => (
                <li key={i} className="flex gap-4 items-start font-roboto text-sm text-neutral-700">
                  <XCircle size={18} className="shrink-0 mt-0.5" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

        </div>
      </section>

      {/* --- CTA FINAL --- */}
      <section className="py-20 px-6 text-center bg-black text-white">
        <h2 className="font-oswald text-4xl md:text-5xl uppercase mb-6">¿Listo para vender?</h2>
        <p className="font-roboto text-neutral-400 text-sm mb-10 max-w-lg mx-auto">
          Haz espacio en tu closet y dinero en tu bolsillo.
        </p>
        <a 
          href="https://wa.me/+593993447232" 
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-3 bg-white text-black px-12 py-5 font-black uppercase tracking-[0.2em] text-xs hover:bg-neutral-200 transition-colors rounded-sm"
        >
          Iniciar Valoración <ArrowRight size={16} />
        </a>
      </section>

      <Footer />
    </main>
  );
}