'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { motion } from 'framer-motion';
import { Package, DollarSign, AlertCircle, CheckCircle, Plus, Truck, ArrowRight, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { apiJson } from '@/lib/api';

interface OrdersSummary {
  total: number;
  por_estado: Record<string, number>;
  ingresos: string;
  reembolsos_pendientes: number;
}
import ErrorState from '@/components/ErrorState';


interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  colorClass: string;
  borderColor: string;
}

// Componente de Tarjeta de Estadística (a nivel de módulo: definido dentro
// del render se volvía a montar en cada render).
function StatCard({ label, value, icon: Icon, colorClass, borderColor }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-white border-l-4 ${borderColor} rounded-r-lg p-5 shadow-sm`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className={`font-roboto text-[10px] uppercase tracking-widest mb-1 ${colorClass}`}>{label}</p>
          <p className="font-oswald text-2xl md:text-3xl font-bold text-neutral-800">{value}</p>
        </div>
        <Icon size={24} className={`opacity-80 ${colorClass}`} aria-hidden="true" />
      </div>
    </motion.div>
  );
}

// El acceso de admin lo verifica app/admin/layout.tsx.
export default function AdminDashboardPage() {
  const user = useAuthStore((s) => s.user);
  // Números calculados en SQL (spec 016): ya no se descarga todo el historial.
  const [summary, setSummary] = useState<OrdersSummary | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiJson<OrdersSummary>(`/pedidos/resumen`)
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setStatus('ready');
      })
      .catch((error) => {
        console.error('Error:', error);
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const count = (...states: string[]) => states.reduce((sum, st) => sum + (summary?.por_estado[st] ?? 0), 0);
  const stats = {
    total: summary?.total ?? 0,
    pendingVerification: count('VERIFYING_PAYMENT'),
    readyToShip: count('PAID'),
    shipped: count('SHIPPED', 'COMPLETED'),
    // Solo pedidos cobrados (spec 014): lo calcula el backend.
    totalRevenue: Number(summary?.ingresos ?? 0),
  };

  if (status === 'loading') {
    return (
      <div className="flex min-h-full items-center justify-center p-10">
        <p role="status" className="font-roboto text-neutral-500 uppercase tracking-widest animate-pulse text-xs">
          Cargando datos...
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-full items-center justify-center p-10">
        <ErrorState
          message="No pudimos cargar las estadísticas."
          onRetry={() => {
            setStatus('loading');
            setReloadKey((k) => k + 1);
          }}
          className="bg-white max-w-lg"
        />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-10 max-w-7xl mx-auto">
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
    </div>
  );
}