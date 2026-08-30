'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { toast } from '@/store/toast.store';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  CheckCircle,
  Truck,
  X,
  MapPin,
  Mail,
  Phone,
  Package,
  User,
  Calendar
} from 'lucide-react';

// --- COMPONENTE MODAL (Responsive Mejorado) ---
interface OrderDetailProps {
  order: any;
  token: string;
  onClose: () => void;
  onStatusChange: () => void;
}

const OrderDetailModal: React.FC<OrderDetailProps> = ({
  order,
  token,
  onClose,
  onStatusChange,
}) => {
  const [loading, setLoading] = useState(false);
  const [trackingInput, setTrackingInput] = useState('');

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SHIPPED':
      case 'COMPLETED':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'PAID':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'VERIFYING_PAYMENT':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'PENDING_PAYMENT':
      case 'WAITING_PROOF':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      default:
        return 'bg-neutral-100 text-neutral-800 border-neutral-300';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      PENDING_PAYMENT: 'Pendiente',
      WAITING_PROOF: 'Comprobante',
      VERIFYING_PAYMENT: 'Verificando',
      PAID: 'Pagado',
      SHIPPED: 'Enviado',
      COMPLETED: 'Completado',
      CANCELLED: 'Cancelado',
    };
    return labels[status] || status;
  };

  const handleUpdateStatus = async (newStatus: string) => {
    if (newStatus === 'SHIPPED' && !trackingInput.trim()) {
      toast.error('Por favor ingresa el número de rastreo');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch(
        `/orders/${order.id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: newStatus,
            tracking_number: trackingInput || undefined,
          }),
        }
      );

      if (res.ok) {
        toast.success(`Orden actualizada a ${getStatusLabel(newStatus)}`);
        onStatusChange();
        onClose();
      } else {
        toast.error('Error al actualizar la orden');
      }
    } catch (error) {
      toast.error('Error al procesar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-t-2xl sm:rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto flex flex-col"
        >
          {/* HEADER RESPONSIVE */}
          <div className="sticky top-0 bg-neutral-900 text-white p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b z-10">
            <div>
              <p className="font-roboto text-[10px] uppercase tracking-widest opacity-70">
                Orden
              </p>
              <h2 className="font-oswald text-2xl sm:text-3xl uppercase tracking-tighter text-black">
                #{order.id.slice(0, 8).toUpperCase()}
              </h2>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
              <div className={`px-3 py-1 rounded border font-oswald text-xs sm:text-sm uppercase font-bold ${getStatusColor(order.status)}`}>
                {getStatusLabel(order.status)}
              </div>
              <button
                onClick={onClose}
                className="bg-white/10 hover:bg-white/20 p-2 rounded-full transition"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* CONTENIDO */}
          <div className="p-4 sm:p-6 space-y-6 sm:space-y-8 pb-10">
            {/* INFORMACIÓN BÁSICA (GRID) */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div className="border rounded p-3 bg-neutral-50">
                <div className="flex items-center gap-2 mb-1 text-neutral-500">
                  <Calendar size={12} />
                  <p className="font-roboto text-[9px] uppercase tracking-widest">Fecha</p>
                </div>
                <p className="font-oswald text-sm sm:text-lg">
                  {new Date(order.created_at).toLocaleDateString('es-EC')}
                </p>
              </div>
              <div className="border rounded p-3 bg-neutral-50">
                <div className="flex items-center gap-2 mb-1 text-neutral-500">
                  <span className="font-bold text-xs">$</span>
                  <p className="font-roboto text-[9px] uppercase tracking-widest text-black">Total</p>
                </div>
                <p className="font-oswald text-sm sm:text-lg font-bold text-neutral-800">
                  ${Number(order.total_amount).toFixed(2)}
                </p>
              </div>
              <div className="border rounded p-3 bg-neutral-50 col-span-2 md:col-span-1">
                <div className="flex items-center gap-2 mb-1 text-neutral-500">
                  <Truck size={12} />
                  <p className="font-roboto text-[9px] uppercase tracking-widest">Rastreo</p>
                </div>
                <p className="font-mono text-sm sm:text-lg font-bold truncate">
                  {order.tracking_number || '---'}
                </p>
              </div>
            </div>

            {/* CLIENTE */}
            <div className="border rounded-lg p-4 sm:p-6 bg-blue-50/50">
              <h3 className="font-oswald text-lg sm:text-xl uppercase mb-3 flex items-center gap-2 text-black">
                <User size={18} /> Cliente
              </h3>
              <div className="space-y-3">
                <div>
                  <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 mb-1">
                    Nombre
                  </p>
                  <p className="font-oswald text-base sm:text-lg text-neutral-300">{order.user?.full_name}</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-grow">
                    <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 mb-1">
                      Email
                    </p>
                    <p className="font-roboto text-xs sm:text-sm flex items-center gap-2 text-neutral-800 break-all">
                      <Mail size={14} className="flex-shrink-0" />
                      {order.user?.email}
                    </p>
                  </div>
                  <div className="flex-grow">
                    <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 mb-1">
                      Teléfono
                    </p>
                    <p className="font-roboto text-xs sm:text-sm flex items-center gap-2 text-neutral-800">
                      <Phone size={14} className="flex-shrink-0" />
                      {order.user?.phone || 'No disponible'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* DIRECCIÓN DE ENVÍO */}
            <div className="border-2 border-green-300 rounded-lg p-4 sm:p-6 bg-green-50/50">
              <h3 className="font-oswald text-lg sm:text-xl uppercase mb-3 text-green-900 flex items-center gap-2">
                <MapPin size={18} /> Envío
              </h3>
              <div className="space-y-3">
                <div>
                  <p className="font-oswald text-neutral-800 text-base sm:text-lg leading-tight">
                    {order.shipping_address_snapshot?.street_address}
                  </p>
                  <p className="font-roboto text-xs sm:text-sm text-neutral-800 mt-1">
                    {order.shipping_address_snapshot?.city}, {order.shipping_address_snapshot?.province}
                  </p>
                </div>

                {order.shipping_address_snapshot?.reference && (
                  <div className="mt-2 p-2 sm:p-3 bg-white/60 rounded border border-green-200">
                    <p className="font-roboto text-[9px] uppercase tracking-widest text-green-700 mb-1">
                      Referencia
                    </p>
                    <p className="font-roboto text-xs sm:text-sm italic text-neutral-800">
                      {order.shipping_address_snapshot.reference}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 pt-4 border-t border-green-200/60">
                  <div>
                    <p className="font-roboto text-[9px] uppercase tracking-widest text-green-700 mb-1">
                      Recibe
                    </p>
                    <p className="font-oswald text-sm text-neutral-600">
                      {order.shipping_address_snapshot?.full_name}
                    </p>
                  </div>
                  <div>
                    <p className="font-roboto text-[9px] uppercase tracking-widest text-green-700 mb-1">
                      Contacto
                    </p>
                    <p className="font-roboto text-xs text-neutral-600">
                      {order.shipping_address_snapshot?.phone}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* PRODUCTOS */}
            <div className="border rounded-lg p-4 sm:p-6">
              <h3 className="font-oswald text-lg sm:text-xl uppercase mb-4 flex items-center gap-2 text-black">
                <Package size={18} /> Productos
              </h3>
              <div className="space-y-3">
                {order.items?.map((item: any) => (
                  <div
                    key={item.id}
                    className="flex gap-3 p-3 border rounded bg-neutral-50 text-neutral-800"
                  >
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded overflow-hidden flex-shrink-0 bg-neutral-200 text-neutral-500">
                      <img
                        src={item.product?.images_urls?.[0] || '/placeholder.jpg'}
                        alt={item.product?.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-grow min-w-0">
                      <h4 className="font-oswald uppercase font-bold text-sm sm:text-base truncate">
                        {item.product?.name}
                      </h4>
                      <p className="font-roboto text-xs text-neutral-600">
                        {item.product?.brand}
                      </p>
                      <p className="font-roboto text-xs sm:text-sm mt-1 font-medium text-neutral-700">
                        {item.quantity} x ${Number(item.price_at_moment).toFixed(2)}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                        <p className="font-oswald text-sm sm:text-base font-bold text-neutral-800">
                            ${(Number(item.price_at_moment) * item.quantity).toFixed(2)}
                        </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-roboto text-neutral-600">Subtotal</span>
                  <span className="font-bold text-neutral-800">${Number(order.subtotal).toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="font-roboto text-neutral-600">Envío</span>
                  <span className="font-bold text-green-600">
                    ${Number(order.shipping_cost).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t pt-3 mt-2">
                  <span className="font-oswald text-lg uppercase text-black">Total</span>
                  <span className="font-oswald text-xl sm:text-2xl font-bold text-neutral-800">
                    ${Number(order.total_amount).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* ACCIONES - CAMBIAR ESTADO */}
            {(order.status === 'VERIFYING_PAYMENT' || order.status === 'PAID') && (
              <div className="border-2 border-orange-300 rounded-lg p-4 sm:p-6 bg-orange-50 sticky bottom-0 sm:static">
                <h3 className="font-oswald text-lg sm:text-xl uppercase mb-3 text-orange-900">
                  Acciones Requeridas
                </h3>

                {order.status === 'VERIFYING_PAYMENT' && (
                  <div className="space-y-4">
                    <p className="font-roboto text-xs sm:text-sm text-orange-800">
                      Confirma que recibiste el pago en tu cuenta bancaria.
                    </p>
                    <button
                      onClick={() => handleUpdateStatus('PAID')}
                      disabled={loading}
                      className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white py-4 sm:py-3 font-oswald uppercase rounded-xl sm:rounded text-sm sm:text-base shadow-lg sm:shadow-none transition"
                    >
                      ✅ Aprobar Pago
                    </button>
                  </div>
                )}

                {order.status === 'PAID' && (
                  <div className="space-y-4">
                    <input
                      type="text"
                      placeholder="Número de rastreo (ej: EC123456789)"
                      value={trackingInput}
                      onChange={(e) => setTrackingInput(e.target.value)}
                      className="w-full border border-orange-300 px-4 py-3 rounded font-roboto text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />

                    <button
                      onClick={() => handleUpdateStatus('SHIPPED')}
                      disabled={loading || !trackingInput.trim()}
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-4 sm:py-3 font-oswald uppercase rounded-xl sm:rounded text-sm sm:text-base shadow-lg sm:shadow-none transition flex items-center justify-center gap-2"
                    >
                      <Truck size={18} />
                      Marcar como Enviado
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

// --- PÁGINA PRINCIPAL (AdminOrdersPage) ---
export default function AdminOrdersPage() {
  const { token, user } = useAuthStore();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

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
      console.error('Error cargando órdenes:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SHIPPED':
      case 'COMPLETED':
        return 'bg-green-100 text-green-700 border-green-300';
      case 'PAID':
        return 'bg-blue-100 text-blue-700 border-blue-300';
      case 'VERIFYING_PAYMENT':
        return 'bg-orange-100 text-orange-700 border-orange-300';
      case 'PENDING_PAYMENT':
      case 'WAITING_PROOF':
        return 'bg-yellow-100 text-yellow-700 border-yellow-300';
      default:
        return 'bg-neutral-100 text-neutral-700 border-neutral-300';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      PENDING_PAYMENT: 'Pendiente',
      WAITING_PROOF: 'Comprobante',
      VERIFYING_PAYMENT: 'Por Revisar',
      PAID: 'Por Enviar',
      SHIPPED: 'Enviado',
      COMPLETED: 'Completado',
      CANCELLED: 'Cancelado',
    };
    return labels[status] || status;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="font-roboto text-neutral-500 uppercase tracking-widest animate-pulse">
          Cargando Panel...
        </p>
      </div>
    );
  }

  const urgentOrders = orders.filter((o) => o.status === 'VERIFYING_PAYMENT');
  const paidOrders = orders.filter((o) => o.status === 'PAID');
  const otherOrders = orders.filter(
    (o) => !['VERIFYING_PAYMENT', 'PAID'].includes(o.status)
  );

  // Componente de Tarjeta de Orden Reutilizable
  const OrderCard = ({ order, borderColor, hoverColor }: any) => (
    <motion.div
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => setSelectedOrder(order)}
      className={`bg-white border ${borderColor} rounded-lg p-4 cursor-pointer shadow-sm hover:shadow-md transition`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* INFO PRINCIPAL */}
        <div className="flex-grow">
          <div className="flex justify-between sm:justify-start items-center gap-2 mb-1">
            <p className="font-oswald text-sm uppercase font-bold">
              #{order.id.slice(0, 8)}
            </p>
            <span className="sm:hidden text-[10px] text-neutral-400">
               {new Date(order.created_at).toLocaleDateString()}
            </span>
          </div>
          
          <p className="font-roboto text-xs text-neutral-800 font-medium">
            {order.user?.full_name}
          </p>
          <p className="font-roboto text-[10px] text-neutral-500 truncate max-w-[200px]">
            {order.user?.email}
          </p>
          
          <div className="mt-2 flex items-center gap-2 text-xs text-neutral-600 bg-neutral-100 w-fit px-2 py-1 rounded">
            <Package size={12} />
            <span>{order.items?.length} items</span>
            <span className="text-neutral-300">|</span>
            <span className="font-bold text-black">${Number(order.total_amount).toFixed(2)}</span>
          </div>
        </div>

        {/* ESTADO Y ACCIÓN */}
        <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0 mt-2 sm:mt-0">
          <div className={`px-3 py-1 rounded border font-oswald text-[10px] sm:text-xs uppercase font-bold ${getStatusColor(order.status)}`}>
            {getStatusLabel(order.status)}
          </div>
          <p className="font-roboto text-[10px] text-neutral-400 sm:mt-2 flex items-center gap-1">
             Ver Detalles <ArrowRight size={10} />
          </p>
        </div>
      </div>
    </motion.div>
  );

  return (
    <main className="min-h-screen bg-neutral-50 pb-20">
      <div className="max-w-7xl mx-auto px-4 py-8 md:p-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 md:mb-12 flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div>
            <h1 className="font-oswald text-3xl md:text-4xl uppercase mb-1 text-black">Panel de Control</h1>
            <p className="font-roboto text-xs md:text-sm text-neutral-600 uppercase tracking-widest">
              Gestión de Órdenes Buuh
            </p>
          </div>
          <div className="bg-white px-4 py-2 rounded-full border shadow-sm text-xs font-bold uppercase tracking-widest">
            Total: {orders.length}
          </div>
        </motion.div>

        {/* --- SECCIÓN 1: URGENTES --- */}
        {urgentOrders.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <h2 className="font-oswald text-lg md:text-2xl uppercase mb-4 text-orange-700 flex items-center gap-2">
              ⚠️ Requieren Atención <span className="text-xs bg-orange-200 px-2 py-0.5 rounded-full text-orange-800">{urgentOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {urgentOrders.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-orange-300" />
              ))}
            </div>
          </motion.section>
        )}

        {/* --- SECCIÓN 2: PARA ENVIAR --- */}
        {paidOrders.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-8"
          >
            <h2 className="font-oswald text-lg md:text-2xl uppercase mb-4 text-blue-700 flex items-center gap-2">
              📦 Listas para Envío <span className="text-xs bg-blue-200 px-2 py-0.5 rounded-full text-blue-800">{paidOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {paidOrders.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-blue-300" />
              ))}
            </div>
          </motion.section>
        )}

        {/* --- SECCIÓN 3: HISTORIAL --- */}
        {otherOrders.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <h2 className="font-oswald text-lg md:text-2xl uppercase mb-4 text-neutral-700">
              📋 Historial
            </h2>
            <div className="space-y-3">
              {otherOrders.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-neutral-200" />
              ))}
            </div>
          </motion.section>
        )}
      </div>

      {/* MODAL */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          token={token!}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={fetchOrders}
        />
      )}
    </main>
  );
}

// Icono auxiliar
import { ArrowRight } from 'lucide-react';