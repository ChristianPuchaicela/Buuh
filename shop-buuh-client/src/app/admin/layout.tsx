'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut,
  Package,
  BarChart3,
  Settings,
  Menu,
  X,
  Store,
  type LucideIcon,
} from 'lucide-react';
import RequireAuth from '@/components/RequireAuth';
import { useDialog } from '@/lib/use-dialog';

const ADMIN_MENU_ID = 'admin-menu';
const MOBILE_QUERY = '(max-width: 767px)';

// true en viewport móvil (< md). En el servidor devuelve false.
function useIsMobile(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(MOBILE_QUERY);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  );
}

interface NavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}

// A nivel de módulo: definido dentro del render se volvía a montar en cada render.
function NavItem({ href, icon: Icon, label, onClick }: NavItemProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-neutral-800 transition text-neutral-300 hover:text-white"
    >
      <Icon size={20} aria-hidden="true" />
      <span className="font-roboto text-sm">{label}</span>
    </Link>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  // Solo ADMIN: sin sesión va a /login?returnUrl=..., con otro rol va a / (spec 010).
  return (
    <RequireAuth role="ADMIN">
      <AdminShell>{children}</AdminShell>
    </RequireAuth>
  );
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isMobile = useIsMobile();
  // En móvil la barra lateral es un drawer modal; en escritorio es una barra fija.
  const drawerIsDialog = isMobile && isMobileMenuOpen;
  const asideRef = useRef<HTMLElement>(null);
  useDialog({ open: drawerIsDialog, containerRef: asideRef, onClose: () => setIsMobileMenuOpen(false) });

  const handleLogout = () => {
    // Cierre voluntario: logout('user') ya vacía el carrito (spec 010)
    logout('user');
    router.push('/');
  };

  return (
    <div className="flex h-screen bg-neutral-100 overflow-hidden">
      
      {/* --- HEADER MÓVIL (Solo visible en celular) --- */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-16 bg-neutral-900 text-white flex items-center justify-between px-4 z-40 border-b border-neutral-800">
        <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white text-black rounded flex items-center justify-center font-oswald font-bold">
                B
            </div>
            <span className="font-oswald uppercase text-lg">Admin</span>
        </div>
        <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={isMobileMenuOpen}
            aria-controls={ADMIN_MENU_ID}
            className="p-2 -m-2"
        >
            <Menu size={24} aria-hidden="true" />
        </button>
      </header>

      {/* --- SIDEBAR DESKTOP & MOBILE DRAWER --- */}
      <AnimatePresence>
        {/* Overlay para móvil */}
        {isMobileMenuOpen && (
            <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
                className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm"
            />
        )}
      </AnimatePresence>

      <aside
        ref={asideRef}
        id={ADMIN_MENU_ID}
        // Drawer cerrado en móvil: fuera del orden de Tab y del árbol de accesibilidad.
        inert={isMobile && !isMobileMenuOpen}
        role={drawerIsDialog ? 'dialog' : undefined}
        aria-modal={drawerIsDialog ? true : undefined}
        aria-label={drawerIsDialog ? 'Menú de administración' : undefined}
        tabIndex={-1}
        className={`outline-none
        fixed md:static inset-y-0 left-0 z-50 w-72 bg-neutral-900 text-white flex flex-col transition-transform duration-300 ease-in-out border-r border-neutral-800
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* LOGO (Visible Desktop / Header Drawer) */}
        <div className="p-6 border-b border-neutral-800 flex items-center justify-between">
          <Link href="/admin/orders" className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white text-neutral-900 rounded-lg flex items-center justify-center" aria-hidden="true">
              <Settings size={20} />
            </div>
            <div>
              <p className="font-oswald text-lg uppercase font-bold">Admin</p>
              <p className="font-roboto text-[10px] text-neutral-400">Buuh Shop</p>
            </div>
          </Link>
          {/* Botón cerrar en móvil */}
          <button type="button" onClick={() => setIsMobileMenuOpen(false)} aria-label="Cerrar menú" className="md:hidden p-2 -m-2 text-neutral-400 hover:text-white">
            <X size={24} aria-hidden="true" />
          </button>
        </div>

        {/* NAVEGACIÓN */}
        <nav aria-label="Administración" className="flex-grow p-4 space-y-2 overflow-y-auto">
          <NavItem href="/admin/orders" icon={Package} label="Órdenes" onClick={() => setIsMobileMenuOpen(false)} />
          <NavItem href="/admin/products/new" icon={BarChart3} label="Productos" onClick={() => setIsMobileMenuOpen(false)} />
          <NavItem href="/admin/settings" icon={Settings} label="Configuración" onClick={() => setIsMobileMenuOpen(false)} />
          <NavItem href="/admin/products" icon={Store} label="Gestión de Tienda" onClick={() => setIsMobileMenuOpen(false)} />
          
          <div className="pt-4 mt-4 border-t border-neutral-800">
             <NavItem href="/" icon={Store} label="Ir a la Tienda" onClick={() => setIsMobileMenuOpen(false)} />
          </div>
        </nav>

        {/* USUARIO Y LOGOUT */}
        <div className="p-4 border-t border-neutral-800 space-y-3 bg-neutral-950">
          <div className="text-xs">
            <p className="text-neutral-400 uppercase tracking-widest mb-1">Usuario</p>
            <p className="font-oswald text-sm text-white truncate">{user?.full_name}</p>
            <p className="text-neutral-500 text-[10px] mt-1 truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-4 py-3 bg-red-600 hover:bg-red-700 rounded-lg transition font-roboto text-sm justify-center font-bold uppercase tracking-wider"
          >
            <LogOut size={16} aria-hidden="true" />
            Salir
          </button>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main id="contenido" tabIndex={-1} className="flex-grow overflow-auto h-screen pt-16 md:pt-0 outline-none">
        {children}
      </main>
    </div>
  );
}