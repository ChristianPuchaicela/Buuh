'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { useCartStore } from '@/store/cart.store'; // Importación correcta
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LogOut, 
  Package, 
  BarChart3, 
  Settings, 
  Menu, 
  X,
  Store 
} from 'lucide-react';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // 1. EXTRAER TOKEN Y USER (Esto es lo que faltaba)
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  // 2. EXTRAER CLEARCART DEL CARRITO
  const clearCart = useCartStore((state) => state.clearCart);
  
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    // Verificar que sea admin
    // Al principio 'loading' es true para evitar parpadeos
    if (!token || user?.role !== 'ADMIN') {
      router.push('/');
    } else {
      setLoading(false);
    }
  }, [token, user, router]);

  const handleLogout = () => {
    // Limpiar el carrito antes de hacer logout
    clearCart();
    // Cerramos sesión
    logout();
    // Redirigimos al home
    router.push('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-900">
        <div className="text-center">
            <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="font-roboto text-white text-xs uppercase tracking-widest">Verificando permisos...</p>
        </div>
      </div>
    );
  }

  const NavItem = ({ href, icon: Icon, label, onClick }: any) => (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-neutral-800 transition text-neutral-300 hover:text-white"
    >
      <Icon size={20} />
      <span className="font-roboto text-sm">{label}</span>
    </Link>
  );

  return (
    <div className="flex h-screen bg-neutral-100 overflow-hidden">
      
      {/* --- HEADER MÓVIL (Solo visible en celular) --- */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-neutral-900 text-white flex items-center justify-between px-4 z-40 border-b border-neutral-800">
        <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white text-black rounded flex items-center justify-center font-oswald font-bold">
                B
            </div>
            <span className="font-oswald uppercase text-lg">Admin</span>
        </div>
        <button onClick={() => setIsMobileMenuOpen(true)} aria-label="Abrir menú">
            <Menu size={24} />
        </button>
      </div>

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

      <aside className={`
        fixed md:static inset-y-0 left-0 z-50 w-72 bg-neutral-900 text-white flex flex-col transition-transform duration-300 ease-in-out border-r border-neutral-800
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* LOGO (Visible Desktop / Header Drawer) */}
        <div className="p-6 border-b border-neutral-800 flex items-center justify-between">
          <Link href="/admin/orders" className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white text-neutral-900 rounded-lg flex items-center justify-center font-oswald font-bold text-lg">
              ⚙️
            </div>
            <div>
              <p className="font-oswald text-lg uppercase font-bold">Admin</p>
              <p className="font-roboto text-[10px] text-neutral-400">Buuh Shop</p>
            </div>
          </Link>
          {/* Botón cerrar en móvil */}
          <button onClick={() => setIsMobileMenuOpen(false)} aria-label="Cerrar menú" className="md:hidden text-neutral-400">
            <X size={24} />
          </button>
        </div>

        {/* NAVEGACIÓN */}
        <nav className="flex-grow p-4 space-y-2 overflow-y-auto">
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
            <LogOut size={16} />
            Salir
          </button>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main className="flex-grow overflow-auto h-screen pt-16 md:pt-0">
        {children}
      </main>
    </div>
  );
}