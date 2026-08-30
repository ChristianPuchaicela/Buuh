'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { motion } from 'framer-motion';
import { ChevronRight, Clock, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

export default function MyOrdersPage() {
  const { token } = useAuthStore();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) fetchMyOrders();
  }, [token]);

  const fetchMyOrders = async () => {
    try {
      const res = await apiFetch(`/orders/my-orders`, {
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SHIPPED':
      case 'COMPLETED':
        return 'bg-green-50 border-green-200';
      case 'PAID':
        return 'bg-blue-50 border-blue-200';
      case 'PENDING_PAYMENT':
      case 'WAITING_PROOF':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-neutral-50 border-neutral-200';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      PENDING_PAYMENT: 'Pendiente de Pago',
      WAITING_PROOF: 'Comprobante Recibido',
      VERIFYING_PAYMENT: 'Verificando Pago',
      PAID: 'Pagado',
      SHIPPED: 'Enviado',
      COMPLETED: 'Completado',
      CANCELLED: 'Cancelado',
    };
    return labels[status] || status;
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-white flex flex-col justify-between">
        <Navbar />
        <div className="flex justify-center items-center flex-grow">
          <p className="font-roboto text-sm text-neutral-400 uppercase tracking-widest">Cargando...</p>
        </div>
        <Footer />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white flex flex-col justify-between">
      <Navbar />

      <section className="pt-24 pb-20 px-6 md:px-12 max-w-5xl mx-auto w-full flex-grow">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-oswald text-4xl uppercase mb-3">Mis Órdenes</h1>
          <p className="font-roboto text-sm text-neutral-500 mb-12 uppercase tracking-widest">
            {orders.length} {orders.length === 1 ? 'orden' : 'órdenes'} en total
          </p>

          {orders.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-20"
            >
              <div className="text-6xl mb-4">🛍️</div>
              <p className="font-roboto text-lg text-neutral-600 mb-8">Aún no has realizado ninguna compra</p>
              <Link
                href="/"
                className="inline-block bg-black text-white px-8 py-3 font-oswald text-sm uppercase hover:bg-neutral-800 transition"
              >
                Explorar Productos
              </Link>
            </motion.div>
          ) : (
            <div className="space-y-4">
              {orders.map((order, idx) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  onClick={() => router.push(`/orders/${order.id}`)}
                  className={`border rounded-lg p-6 cursor-pointer transition hover:shadow-lg ${getStatusColor(order.status)}`}
                >
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="flex-grow">
                      <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 mb-1">
                        Orden #{order.id.slice(0, 8).toUpperCase()}
                      </p>
                      <p className="font-roboto text-sm text-neutral-600">
                        {new Date(order.created_at).toLocaleDateString('es-EC', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="flex items-center gap-2 justify-end mb-2">
                        {order.status === 'PENDING_PAYMENT' || order.status === 'WAITING_PROOF' ? (
                          <Clock size={16} className="text-yellow-600" />
                        ) : (
                          <CheckCircle size={16} className="text-green-600" />
                        )}
                        <p className="font-oswald text-sm uppercase font-bold">
                          {getStatusLabel(order.status)}
                        </p>
                      </div>
                      <p className="font-oswald text-2xl font-bold text-neutral-900">
                        ${Number(order.total_amount).toFixed(2)}
                      </p>
                    </div>
                  </div>

                  {/* PRODUCTOS PREVIEW */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                    {order.items?.slice(0, 3).map((item: any) => (
                      <div key={item.id} className="relative w-full aspect-square rounded overflow-hidden bg-neutral-100">
                        <img
                          src={item.product?.images_urls?.[0] || '/placeholder.jpg'}
                          alt={item.product?.name}
                          className="w-full h-full object-cover"
                        />
                        {item.quantity > 1 && (
                          <div className="absolute top-1 right-1 bg-black text-white text-[10px] font-bold px-2 py-1 rounded-full">
                            x{item.quantity}
                          </div>
                        )}
                      </div>
                    ))}
                    {order.items?.length > 3 && (
                      <div className="flex items-center justify-center rounded bg-neutral-100">
                        <p className="font-oswald text-sm font-bold text-neutral-500">
                          +{order.items.length - 3}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* INFO FOOTER */}
                  <div className="flex items-center justify-between pt-4 border-t border-neutral-300/50">
                    <div className="flex flex-col gap-2">
                      {order.tracking_number && (
                        <div>
                          <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-600 mb-1">
                            Rastreo
                          </p>
                          <p className="font-mono text-sm font-bold text-neutral-900">{order.tracking_number}</p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-neutral-600 group">
                      <p className="font-roboto text-xs uppercase tracking-widest">Ver Detalles</p>
                      <ChevronRight size={18} className="group-hover:translate-x-1 transition" />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </section>

      <Footer />
    </main>
  );
}