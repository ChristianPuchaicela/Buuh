'use client';
import { useRef, useState } from 'react';
import { motion, Variants, AnimatePresence } from 'framer-motion';
import { Menu, X, ShoppingBag, User, Instagram, Facebook, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useAuthStore } from '@/store/auth.store';
import { useCartStore } from '@/store/cart.store';
import { usePathname } from 'next/navigation';
import { useDialog } from '@/lib/use-dialog';

const MOBILE_MENU_ID = 'menu-movil';

const linkVars: Variants = {
  initial: {
    y: "100%",
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
  },
  open: {
    y: 0,
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  },
};

const containerVars = {
  initial: { transition: { staggerChildren: 0.09, staggerDirection: -1 } },
  open: { transition: { delayChildren: 0.2, staggerChildren: 0.09, staggerDirection: 1 } },
};

const menuItems = [
  { name: 'Home', href: '/' },
  { name: 'Catálogo', href: '/productos' },
  { name: 'Vender Ropa', href: '/vender' },
  { name: 'Historia', href: '/#historia' },
  { name: 'Mis Órdenes', href: '/perfil/pedidos', authRequired: true },
  { name: 'Admin Panel', href: '/admin/orders', adminOnly: true },
  { name: 'Crear Item', href: '/admin/products/new', adminOnly: true },
  { name: 'Perfil', href: '/perfil', authRequired: true },
];

export default function Navbar() {
  const pathname = usePathname();
  // El menú se considera abierto solo en la ruta donde se abrió: si la ruta
  // cambia (enlace, botón atrás) se cierra solo, sin un efecto que lo resetee.
  const [openAtPath, setOpenAtPath] = useState<string | null>(null);
  const isMobileMenuOpen = openAtPath === pathname;
  const closeMenu = () => setOpenAtPath(null);

  const isAuth = useAuthStore((s) => s.isAuth);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const items = useCartStore((s) => s.items);

  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // Foco atrapado, Escape y devolución del foco (spec 012). La hamburguesa
  // queda dentro del ciclo de Tab porque hace de botón "cerrar".
  useDialog({ open: isMobileMenuOpen, containerRef: menuRef, onClose: closeMenu, includeRefs: [toggleRef] });

  const cartCount = items.reduce((acc, item) => acc + item.quantity, 0);

  const filteredMenu = menuItems.filter((item) => {
    if (item.adminOnly && user?.role !== 'ADMIN') return false;
    if (item.authRequired && !isAuth) return false;
    return true;
  });

  return (
    <>
      <nav aria-label="Principal" className="fixed top-0 left-0 w-full flex justify-between items-center px-6 py-6 md:px-12 z-50 bg-white/80 backdrop-blur-md border-b border-transparent transition-colors duration-300">
        {/* LOGO */}
        <Link href="/" className="text-2xl font-oswald font-bold tracking-tighter z-50 text-black">
          Buuh
        </Link>

        {/* DESKTOP MENU */}
        <div className="hidden md:flex gap-10 font-roboto text-[11px] font-bold tracking-[0.2em] uppercase text-neutral-500">
          {filteredMenu.filter(i => i.name !== 'Home').map((item) => (
            <Link key={item.name} href={item.href} className="hover:text-brand transition-colors relative group">
              {item.name}
              <span className="absolute -bottom-1 left-0 w-0 h-[1px] bg-brand transition-all duration-300 group-hover:w-full" aria-hidden="true"></span>
            </Link>
          ))}
        </div>

        {/* ACCIONES */}
        <div className="flex items-center gap-4 z-50">
          {/* p-2 -m-2: área táctil de 36×36 sin cambiar el tamaño visual del ícono */}
          <Link
            href="/carrito"
            className="relative group p-2 -m-2"
            aria-label={cartCount > 0 ? `Carrito, ${cartCount} ${cartCount === 1 ? 'producto' : 'productos'}` : 'Carrito'}
          >
            <ShoppingBag size={20} strokeWidth={1.5} className="text-neutral-800 group-hover:scale-110 transition-transform" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="absolute top-1 right-1 bg-brand text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center" aria-hidden="true">
                {cartCount}
              </span>
            )}
          </Link>

          {isAuth ? (
            <div className="hidden md:flex items-center gap-6 pl-6 ml-2 border-l border-neutral-200">
               <Link href="/perfil" className="flex items-center gap-2 font-roboto text-[10px] font-black uppercase tracking-widest text-black hover:text-neutral-500 transition-colors">
                  <User size={16} aria-hidden="true" /> {user?.full_name?.split(' ')[0]}
               </Link>
               <button onClick={() => logout('user')} className="font-roboto text-[9px] font-bold text-neutral-500 tracking-widest hover:text-red-600 transition-colors py-2">
                 SALIR
               </button>
            </div>
          ) : (
            <Link href="/login" className="hidden md:block ml-2 font-roboto text-[10px] font-black tracking-widest border border-black px-6 py-2 bg-black text-white hover:bg-white hover:text-black transition-all duration-300">
              LOGIN
            </Link>
          )}

          {/* MOBILE TOGGLE ICON */}
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setOpenAtPath(isMobileMenuOpen ? null : pathname)}
            className="md:hidden p-2 -m-1 text-black z-50 relative"
            aria-label={isMobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={isMobileMenuOpen}
            aria-controls={MOBILE_MENU_ID}
          >
             <motion.div animate={{ rotate: isMobileMenuOpen ? 90 : 0 }}>
                {isMobileMenuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
             </motion.div>
          </button>
        </div>
      </nav>

      {/* --- MENU MÓVIL "EDITORIAL STYLE" --- */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            ref={menuRef}
            id={MOBILE_MENU_ID}
            role="dialog"
            aria-modal="true"
            aria-label="Menú"
            tabIndex={-1}
            initial={{ height: 0 }}
            animate={{ height: "100vh" }}
            exit={{ height: 0, transition: { delay: 0.5, duration: 0.5 } }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            className="fixed top-0 left-0 w-full bg-black z-40 overflow-hidden flex flex-col justify-between outline-none"
          >
            {/* Contenedor de Links */}
            <div className="flex flex-col justify-center h-full px-6 pb-20 pt-24">
              <motion.ul
                variants={containerVars}
                initial="initial"
                animate="open"
                exit="initial"
                className="flex flex-col gap-2"
              >
                {filteredMenu.map((item, index) => (
                  <li key={item.name} className="overflow-hidden">
                    <motion.div variants={linkVars} className="flex items-start gap-4 group">
                      <span className="font-roboto text-[10px] text-neutral-500 mt-2 font-bold" aria-hidden="true">0{index + 1}</span>
                      <Link
                        href={item.href}
                        className="font-oswald text-5xl sm:text-7xl uppercase text-white tracking-tighter hover:text-neutral-400 transition-colors"
                        onClick={closeMenu}
                      >
                        {item.name}
                      </Link>
                    </motion.div>
                  </li>
                ))}
              </motion.ul>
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
                        <Link href="/login" onClick={closeMenu} className="flex items-center gap-2 text-white font-roboto text-xs tracking-widest uppercase py-2">
                           Ingresar a tu cuenta <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                    ) : (
                        <div className="flex flex-col gap-2">
                             <span className="text-neutral-400 font-roboto text-[10px] tracking-widest uppercase">Hola, {user?.full_name}</span>
                             <button type="button" onClick={() => { logout('user'); closeMenu(); }} className="text-red-500 font-roboto text-xs tracking-widest uppercase text-left py-2">
                                Cerrar Sesión
                             </button>
                        </div>
                    )}

                    <div className="flex gap-4 mt-2 items-center">
                         <a
                           href="https://www.instagram.com/shop.buuh/"
                           target="_blank"
                           rel="noopener noreferrer"
                           aria-label="Instagram de Buuh (se abre en otra pestaña)"
                           className="p-1.5 -m-1.5 text-neutral-400 hover:text-white transition-colors"
                         >
                           <Instagram size={20} aria-hidden="true" />
                         </a>
                         {/* Sin enlace real todavía (ver auditoría U7): decorativo, no interactivo */}
                         <Facebook size={20} className="text-neutral-600" aria-hidden="true" />
                    </div>
                </div>

                <div className="text-right" aria-hidden="true">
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
