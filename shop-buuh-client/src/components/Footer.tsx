'use client';
import Link from 'next/link';
import { Instagram, Facebook, Send } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="w-full bg-black text-white pt-20 pb-10 px-6 md:px-12 mt-auto border-t border-neutral-900">
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-16 mb-20 border-b border-neutral-900 pb-16">
        
        {/* Marca */}
        <div className="flex flex-col gap-8">
            <Link href="/" className="font-oswald text-4xl tracking-tighter hover:opacity-80 transition-opacity">Buuh</Link>
            <p className="font-roboto text-xs text-neutral-400 leading-loose max-w-xs uppercase tracking-widest">
                Redefiniendo el lujo sostenible en Ecuador. Piezas únicas con historias que merecen continuar.
            </p>
        </div>

        {/* Explorar */}
        <div className="flex flex-col gap-5">
            <h2 className="font-oswald text-[11px] uppercase tracking-[0.3em] text-neutral-400 mb-2 font-bold">Explorar</h2>
            <Link href="/productos" className="font-roboto text-[10px] hover:text-white text-neutral-400 transition-colors uppercase tracking-[0.15em]">Novedades</Link>
            <Link href="/#historia" className="font-roboto text-[10px] hover:text-white text-neutral-400 transition-colors uppercase tracking-[0.15em]">Nuestra Historia</Link>
            <Link href="/productos?genero=femenino" className="font-roboto text-[10px] hover:text-white text-neutral-400 transition-colors uppercase tracking-[0.15em]">Catálogo Mujer</Link>
            <Link href="/productos?genero=masculino" className="font-roboto text-[10px] hover:text-white text-neutral-400 transition-colors uppercase tracking-[0.15em]">Catálogo Hombre</Link>
        </div>

        {/* Soporte */}
        <div className="flex flex-col gap-5">
            <h2 className="font-oswald text-[11px] uppercase tracking-[0.3em] text-neutral-400 mb-2 font-bold">Soporte</h2>
            <Link href="/perfil/pedidos" className="font-roboto text-[10px] hover:text-white text-neutral-400 transition-colors uppercase tracking-[0.15em]">Rastrear Pedido</Link>
            <Link href="#" className="font-roboto text-[10px] hover:text-white text-neutral-400 transition-colors uppercase tracking-[0.15em]">Envíos y Devoluciones</Link>
            <Link href="#" className="font-roboto text-[10px] hover:text-white text-neutral-400 transition-colors uppercase tracking-[0.15em]">Preguntas Frecuentes</Link>
        </div>

        {/* Newsletter */}
        <div className="flex flex-col gap-6">
            <h2 className="font-oswald text-[11px] uppercase tracking-[0.3em] text-neutral-400 mb-2 font-bold">Newsletter</h2>
            <p className="font-roboto text-[10px] text-neutral-400 uppercase tracking-widest leading-relaxed">
                Recibe acceso anticipado a los &ldquo;Drops&rdquo; semanales.
            </p>
            <form className="flex border-b border-neutral-800 pb-2 group focus-within:border-white transition-colors">
                <input
                    type="email"
                    placeholder="TU EMAIL"
                    aria-label="Correo electrónico para el newsletter"
                    className="bg-transparent border-none outline-none text-[10px] font-roboto tracking-[0.2em] w-full placeholder:text-neutral-700 uppercase"
                />
                <button type="submit" aria-label="Suscribirse al newsletter" className="p-2 -m-2 text-neutral-500 hover:text-white transition-colors">
                    <Send size={14} aria-hidden="true" />
                </button>
            </form>
            <div className="flex gap-6 mt-2">
                <a href="https://www.instagram.com/shop.buuh/" target="_blank" rel="noopener noreferrer" aria-label="Instagram de Buuh (se abre en otra pestaña)" className="p-1.5 -m-1.5 text-neutral-500 hover:text-white transition-colors"><Instagram size={18} aria-hidden="true" /></a>
                <a href="#" aria-label="Facebook" className="p-1.5 -m-1.5 text-neutral-500 hover:text-white transition-colors"><Facebook size={18} aria-hidden="true" /></a>
            </div>
        </div>
      </div>

      {/* --- BOTTOM --- */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-8">
        <p className="font-roboto text-[9px] text-neutral-400 tracking-[0.3em] uppercase">
            © 2025 Buuh - Basado en Quito, Ecuador.
        </p>
        <div className="flex gap-8">
             <Link href="#" className="font-roboto text-[9px] text-neutral-400 tracking-[0.3em] uppercase hover:text-white transition-colors">Privacidad</Link>
             <Link href="#" className="font-roboto text-[9px] text-neutral-400 tracking-[0.3em] uppercase hover:text-white transition-colors">Términos</Link>
        </div>
      </div>
    </footer>
  );
}