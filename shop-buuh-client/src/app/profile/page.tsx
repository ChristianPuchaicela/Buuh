'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Package, LogOut, Heart, Settings, TrendingUp } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import RequireAuth from '@/components/RequireAuth';

export default function ProfilePage() {
  return (
    <RequireAuth>
      <Profile />
    </RequireAuth>
  );
}

function Profile() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();

  if (!user) return null;

  const firstName = user.full_name?.split(' ')[0] || 'User';

  const menuOptions = [
    { 
      title: 'Mis Órdenes', 
      desc: 'Rastrea tus compras y revisa tu historial.', 
      href: '/profile/orders', 
      icon: <Package size={24} strokeWidth={1} />,
      delay: 0.1
    },
    { 
      title: 'Vender Ropa', 
      desc: 'Gestiona tus ventas y cotizaciones.', 
      href: '/sell', 
      icon: <TrendingUp size={24} strokeWidth={1} />,
      delay: 0.2
    },
    { 
      title: 'Wishlist', 
      desc: 'Tus piezas favoritas guardadas.', 
      href: '/profile/wishlist', 
      icon: <Heart size={24} strokeWidth={1} />,
      delay: 0.3
    },
    { 
      title: 'Ajustes', 
      desc: 'Direcciones y detalles de la cuenta.', 
      href: '#', 
      icon: <Settings size={24} strokeWidth={1} />,
      delay: 0.4
    },
  ];

  return (
    <main className="min-h-screen bg-white flex flex-col justify-between">
      <Navbar />
      
      <section className="pt-32 pb-20 px-6 md:px-12 max-w-7xl mx-auto w-full flex-grow">
        
        {/* --- HEADER --- */}
        <div className="flex flex-col md:flex-row justify-between items-end border-b border-neutral-100 pb-12 mb-16 gap-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className="font-roboto text-[10px] font-black uppercase tracking-[0.3em] text-neutral-500 block mb-4">
              Mi Cuenta
            </span>
            <h1 className="font-oswald text-5xl md:text-7xl uppercase leading-none text-black">
              Hola, <br/> {firstName}.
            </h1>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-right"
          >
            <p className="font-roboto text-xs text-neutral-500 uppercase tracking-widest mb-1">
              Miembro desde 2025
            </p>
            <p className="font-roboto text-xs text-neutral-500 tracking-widest lowercase">
              {user.email}
            </p>
          </motion.div>
        </div>

        {/* --- GRID DE OPCIONES --- */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {menuOptions.map((item) => (
            <Link key={item.title} href={item.href} className="group text-neutral-900">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: item.delay }}
                className="h-full border border-neutral-100 p-8 hover:border-black transition-colors duration-500 flex flex-col justify-between min-h-[200px] bg-neutral-50/50 hover:bg-white"
              >
                <div className="flex justify-between items-start mb-8">
                  <div className="text-neutral-500 group-hover:text-black transition-colors duration-500">
                    {item.icon}
                  </div>
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-500 font-roboto text-[9px] uppercase tracking-widest">
                    Ver más
                  </span>
                </div>
                
                <div>
                  <h3 className="font-oswald text-xl uppercase mb-2 group-hover:translate-x-1 transition-transform duration-300">
                    {item.title}
                  </h3>
                  <p className="font-roboto text-[10px] text-neutral-500 leading-relaxed uppercase tracking-wide group-hover:text-neutral-600">
                    {item.desc}
                  </p>
                </div>
              </motion.div>
            </Link>
          ))}
        </div>

        {/* --- LOGOUT BUTTON --- */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-20 flex justify-center md:justify-start"
        >
          <button 
            onClick={() => {
              logout('user');
              router.push('/login');
            }}
            className="flex items-center gap-3 text-red-500 hover:text-red-700 transition-colors font-roboto text-[10px] font-black uppercase tracking-[0.2em] border-b border-transparent hover:border-red-700 pb-1"
          >
            <LogOut size={16} /> Cerrar Sesión
          </button>
        </motion.div>

      </section>

      {/* --- ADMIN BANNER (Solo si es admin) --- */}
      {user.role === 'ADMIN' && (
        <motion.div 
          initial={{ height: 0 }}
          animate={{ height: 'auto' }}
          className="bg-black text-white py-4 px-6 md:px-12 flex justify-between items-center"
        >
          <span className="font-roboto text-[10px] uppercase tracking-widest">Modo Administrador Activo</span>
          <Link href="/admin/orders" className="font-oswald text-sm uppercase border-b border-white hover:opacity-70">
             Ir al Panel →
          </Link>
        </motion.div>
      )}

      <Footer />
    </main>
  );
}