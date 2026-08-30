'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { motion } from 'framer-motion';
import { Package, DollarSign, AlertCircle, CheckCircle, Plus, Truck, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

export default function AdminDashboardPage() {
  const { token, user } = useAuthStore();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || user?.role !== 'ADMIN') {
      router.push('/');
      return;
    }
    fetchOrders();
  }, [token, user, router]);

  const fetchOrders = async () => {
    try {
      const res = await apiFetch(`/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setOrders(data);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const stats = {
    total: orders.length,
    pendingVerification: orders.filter((o) => o.status === 'VERIFYING_PAYMENT').length,
    readyToShip: orders.filter((o) => o.status === 'PAID').length,
    shipped: orders.filter((o) => o.status === 'SHIPPED' || o.status === 'COMPLETED').length,
    totalRevenue: orders.reduce((sum, o) => sum + Number(o.total_amount), 0),
  };

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center p-10">
        <p className="font-roboto text-neutral-400 uppercase tracking-widest animate-pulse text-xs">
          Cargando datos...
        </p>
      </div>
    );
  }

  // Componente de Tarjeta de Estadística
  const StatCard = ({ label, value, icon: Icon, colorClass, borderColor }: any) => (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-white border-l-4 ${borderColor} rounded-r-lg p-5 shadow-sm`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className={`font-roboto text-[10px] uppercase tracking-widest mb-1 ${colorClass}`}>
            {label}
          </p>
          <p className="font-oswald text-2xl md:text-3xl font-bold text-neutral-800">
            {value}
          </p>
        </div>
        <Icon size={24} className={`opacity-80 ${colorClass.replace('text-', 'text-opacity-100 text-')}`} />
      </div>
    </motion.div>
  );

  return (
    <main className="p-4 md:p-10 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        
        {/* ENCABEZADO */}
        <div className="mb-8 md:mb-12">
            <h1 className="font-oswald text-3xl md:text-4xl uppercase mb-2">Dashboard</h1>
            <p className="font-roboto text-xs md:text-sm text-neutral-500 uppercase tracking-widest">
            Bienvenido, {user?.full_name?.split(' ')[0]}
            </p>
        </div>

        {/* ESTADÍSTICAS GRID RESPONSIVE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
            <StatCard 
                label="Ingresos Totales" 
                value={`$${stats.totalRevenue.toFixed(2)}`} 
                icon={DollarSign} 
                colorClass="text-green-600" 
                borderColor="border-green-500"
            />
            <StatCard 
                label="Por Aprobar" 
                value={stats.pendingVerification} 
                icon={AlertCircle} 
                colorClass="text-orange-600" 
                borderColor="border-orange-500"
            />
            <StatCard 
                label="Listas p/ Enviar" 
                value={stats.readyToShip} 
                icon={Package} 
                colorClass="text-blue-600" 
                borderColor="border-blue-500"
            />
             <StatCard 
                label="Total Órdenes" 
                value={stats.total} 
                icon={CheckCircle} 
                colorClass="text-neutral-600" 
                borderColor="border-neutral-500"
            />
        </div>

        {/* ACCIONES RÁPIDAS */}
        <section>
            <h2 className="font-oswald text-xl md:text-2xl uppercase mb-5 flex items-center gap-2">
                Accesos Directos
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            <Link
                href="/admin/orders"
                className="group relative bg-orange-600 text-white rounded-xl p-6 overflow-hidden shadow-lg hover:shadow-xl transition-all hover:-translate-y-1"
            >
                <div className="absolute right-0 top-0 opacity-10 transform translate-x-4 -translate-y-4">
                    <AlertCircle size={100} />
                </div>
                <div className="relative z-10">
                    <div className="bg-white/20 w-fit p-2 rounded-lg mb-4">
                        <AlertCircle size={24} />
                    </div>
                    <h3 className="font-oswald text-lg uppercase font-bold mb-1">
                        Verificar Pagos
                    </h3>
                    <p className="font-roboto text-xs opacity-90 mb-4">
                        {stats.pendingVerification} órdenes requieren tu atención inmediata.
                    </p>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest bg-black/20 w-fit px-3 py-2 rounded group-hover:bg-black/30 transition">
                        Gestionar <ArrowRight size={12} />
                    </div>
                </div>
            </Link>

            <Link
                href="/admin/orders"
                className="group relative bg-blue-600 text-white rounded-xl p-6 overflow-hidden shadow-lg hover:shadow-xl transition-all hover:-translate-y-1"
            >
                 <div className="absolute right-0 top-0 opacity-10 transform translate-x-4 -translate-y-4">
                    <Truck size={100} />
                </div>
                <div className="relative z-10">
                    <div className="bg-white/20 w-fit p-2 rounded-lg mb-4">
                        <Package size={24} />
                    </div>
                    <h3 className="font-oswald text-lg uppercase font-bold mb-1">
                        Centro de Envíos
                    </h3>
                    <p className="font-roboto text-xs opacity-90 mb-4">
                        {stats.readyToShip} paquetes listos para despacho.
                    </p>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest bg-black/20 w-fit px-3 py-2 rounded group-hover:bg-black/30 transition">
                        Ver Lista <ArrowRight size={12} />
                    </div>
                </div>
            </Link>

            <Link
                href="/admin/products/new"
                className="group relative bg-neutral-800 text-white rounded-xl p-6 overflow-hidden shadow-lg hover:shadow-xl transition-all hover:-translate-y-1"
            >
                 <div className="absolute right-0 top-0 opacity-10 transform translate-x-4 -translate-y-4">
                    <Plus size={100} />
                </div>
                <div className="relative z-10">
                    <div className="bg-white/20 w-fit p-2 rounded-lg mb-4">
                        <Plus size={24} />
                    </div>
                    <h3 className="font-oswald text-lg uppercase font-bold mb-1">
                        Nuevo Producto
                    </h3>
                    <p className="font-roboto text-xs opacity-90 mb-4">
                        Agrega stock o lanza una nueva colección.
                    </p>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest bg-white/10 w-fit px-3 py-2 rounded group-hover:bg-white/20 transition">
                        Crear <ArrowRight size={12} />
                    </div>
                </div>
            </Link>

            </div>
        </section>

      </motion.div>
    </main>
  );
}