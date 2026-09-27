'use client';
import { useState, useEffect } from 'react';
import { motion, Variants, AnimatePresence } from 'framer-motion';
import { Menu, X, ShoppingBag, User, Instagram, Facebook, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useAuthStore } from '@/store/auth.store';
import { useCartStore } from '@/store/cart.store';
import { usePathname } from 'next/navigation';

export default function Navbar() {
  // 1. HOOKS SIEMPRE AL INICIO (Antes de cualquier return)
  const linkVars: Variants = {
  initial: {
    y: "100%",
    transition: {
      duration: 0.5,
      // Si el arreglo [0.22, 1, 0.36, 1] da error, puedes usar un string predefinido
      // o asegurar el tipo del arreglo
      ease: [0.22, 1, 0.36, 1] 
    }
  },
  open: {
    y: 0,
    transition: {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1]
    }
  }
};
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isAuth, user, logout } = useAuthStore();
  const { items } = useCartStore();

  const cartCount = items.reduce((acc, item) => acc + item.quantity, 0);

  // Bloquear scroll cuando el menú está abierto
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
  }, [isMobileMenuOpen]);

  // 2. LÓGICA DE MENÚ
  const menuItems = [
    { name: 'Home', href: '/' },
    { name: 'Catálogo', href: '/products' },
    { name: 'Vender Ropa', href: '/sell' },
    { name: 'Mis Órdenes', href: '/profile/orders', authRequired: true },
    { name: 'Admin Panel', href: '/admin/orders', adminOnly: true },
    { name: 'Crear Item', href: '/admin/products/new', adminOnly: true },
    { name: 'Perfil', href: '/profile', authRequired: true },
  ];

  const filteredMenu = menuItems.filter(item => {
    if (item.adminOnly && user?.role !== 'ADMIN') return false;
    if (item.authRequired && !isAuth) return false;
    return true;
  });

  // Variantes de animación
  const containerVars = {
    initial: { transition: { staggerChildren: 0.09, staggerDirection: -1 } },
    open: { transition: { delayChildren: 0.2, staggerChildren: 0.09, staggerDirection: 1 } }
  };


  // 3. CONDICIÓN DE OCULTAMIENTO (AHORA SÍ ES SEGURO)
  // Si estamos en /admin, no mostramos nada, pero los hooks ya se ejecutaron arriba.
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  // 4. RENDERIZADO DEL NAVBAR PÚBLICO
  return (
    <>
      <nav className="fixed top-0 left-0 w-full flex justify-between items-center px-6 py-6 md:px-12 z-50 bg-white/80 backdrop-blur-md border-b border-transparent transition-colors duration-300">
        {/* LOGO */}
        <Link href="/" className="text-2xl font-oswald font-bold tracking-tighter z-50 text-black">
          Buuh
        </Link>
        
        {/* DESKTOP MENU */}
        <div className="hidden md:flex gap-10 font-roboto text-[11px] font-bold tracking-[0.2em] uppercase text-neutral-500">
          {filteredMenu.filter(i => i.name !== 'Home').map((item) => (
            <Link key={item.name} href={item.href} className="hover:text-brand transition-colors relative group">
              {item.name}
              <span className="absolute -bottom-1 left-0 w-0 h-[1px] bg-brand transition-all duration-300 group-hover:w-full"></span>
            </Link>
          ))}
        </div>

        {/* ACCIONES */}
        <div className="flex items-center gap-6 z-50">
          <Link href="/cart" className="relative group" aria-label="Carrito">
            <ShoppingBag size={20} strokeWidth={1.5} className="text-neutral-800 group-hover:scale-110 transition-transform" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-brand text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          {isAuth ? (
            <div className="hidden md:flex items-center gap-6 pl-6 border-l border-neutral-200">
               <Link href="/profile" className="flex items-center gap-2 font-roboto text-[10px] font-black uppercase tracking-widest text-black hover:text-neutral-500 transition-colors">
                  <User size={16} /> {user?.full_name?.split(' ')[0]}
               </Link>
               <button onClick={() => logout('user')} className="font-roboto text-[9px] font-bold text-neutral-500 tracking-widest hover:text-red-600 transition-colors">
                 SALIR
               </button>
            </div>
          ) : (
            <Link href="/login" className="hidden md:block font-roboto text-[10px] font-black tracking-widest border border-black px-6 py-2 bg-black text-white hover:bg-white hover:text-black transition-all duration-300">
              LOGIN
            </Link>
          )}

          {/* MOBILE TOGGLE ICON */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-1 text-black z-50 relative"
            aria-label={isMobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
          >
             <motion.div animate={{ rotate: isMobileMenuOpen ? 90 : 0 }}>
                {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
             </motion.div>
          </button>
        </div>
      </nav>

      {/* --- MENU MÓVIL "EDITORIAL STYLE" --- */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ height: 0 }}
            animate={{ height: "100vh" }}
            exit={{ height: 0, transition: { delay: 0.5, duration: 0.5 } }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            className="fixed top-0 left-0 w-full bg-black z-40 overflow-hidden flex flex-col justify-between"
          >
            {/* Contenedor de Links */}
            <div className="flex flex-col justify-center h-full px-6 pb-20 pt-24">
              <motion.div 
                variants={containerVars}
                initial="initial"
                animate="open"
                exit="initial"
                className="flex flex-col gap-2"
              >
                {filteredMenu.map((item, index) => (
                  <div key={item.name} className="overflow-hidden">
                    <motion.div variants={linkVars} className="flex items-start gap-4 group">
                      <span className="font-roboto text-[10px] text-neutral-500 mt-2 font-bold">0{index + 1}</span>
                      <Link 
                        href={item.href} 
                        className="font-oswald text-5xl sm:text-7xl uppercase text-white tracking-tighter hover:text-neutral-400 transition-colors"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        {item.name}
                      </Link>
                    </motion.div>
                  </div>
                ))}
              </motion.div>
            </div>

            {/* Footer del Menú */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="absolute bottom-0 w-full p-8 border-t border-neutral-800 bg-black flex justify-between items-end"
            >
                <div className="flex flex-col gap-4">
                    {/* Auth Mobile */}
                    {!isAuth ? (
                        <Link href="/login" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-2 text-white font-roboto text-xs tracking-widest uppercase">
                           Ingresar a tu cuenta <ArrowRight size={14} />
                        </Link>
                    ) : (
                        <div className="flex flex-col gap-2">
                             <span className="text-neutral-400 font-roboto text-[10px] tracking-widest uppercase">Hola, {user?.full_name}</span>
                             <button onClick={() => { logout('user'); setIsMobileMenuOpen(false); }} className="text-red-500 font-roboto text-xs tracking-widest uppercase text-left">
                                Cerrar Sesión
                             </button>
                        </div>
                    )}
                    
                    <div className="flex gap-4 mt-2">
                         <Instagram size={20} className="text-neutral-500 hover:text-white transition-colors cursor-pointer" />
                         <Facebook size={20} className="text-neutral-500 hover:text-white transition-colors cursor-pointer" />
                    </div>
                </div>

                <div className="text-right">
                    <p className="text-neutral-600 font-oswald text-4xl leading-none">QUITO</p>
                    <p className="text-neutral-700 font-roboto text-[9px] tracking-[0.3em] uppercase">Ecuador</p>
                </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}