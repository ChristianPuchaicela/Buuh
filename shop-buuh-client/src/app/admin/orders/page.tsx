'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from '@/store/toast.store';
import { apiFetch, apiJson } from '@/lib/api';
import ErrorState from '@/components/ErrorState';
import { autoConfirmedDeunaPayment, type Order, type OrderStatus } from '@/types/order';
import { useDialog } from '@/lib/use-dialog';
import { motion } from 'framer-motion';
import { imageSrc } from '@/lib/image-src';
import {
  Truck,
  X,
  MapPin,
  Mail,
  Phone,
  Package,
  User,
  Calendar,
  ArrowRight,
  CheckCircle,
  AlertTriangle,
  ClipboardList,
} from 'lucide-react';

// --- COMPONENTE MODAL (Responsive Mejorado) ---
interface OrderDetailProps {
  order: Order;
  onClose: () => void;
  onStatusChange: () => void;
}

const OrderDetailModal: React.FC<OrderDetailProps> = ({
  order,
  onClose,
  onStatusChange,
}) => {
  const [loading, setLoading] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  // Foco atrapado, Escape para cerrar y foco de vuelta a la tarjeta (spec 012).
  useDialog({ open: true, containerRef: dialogRef, onClose });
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
        `/pedidos/${order.id}/estado`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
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
    } catch {
      toast.error('Error al procesar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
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
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Orden #${order.id.slice(0, 8).toUpperCase()}`}
          tabIndex={-1}
          onClick={(e) => e.stopPropagation()}
          className="outline-none bg-white rounded-t-2xl sm:rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto flex flex-col"
        >
          {/* HEADER RESPONSIVE */}
          <div className="sticky top-0 bg-neutral-900 text-white p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b z-10">
            <div>
              <p className="font-roboto text-[10px] uppercase tracking-widest opacity-70">
                Orden
              </p>
              <h2 className="font-oswald text-2xl sm:text-3xl uppercase tracking-tighter text-white">
                #{order.id.slice(0, 8).toUpperCase()}
              </h2>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
              <div className={`px-3 py-1 rounded border font-oswald text-xs sm:text-sm uppercase font-bold ${getStatusColor(order.status)}`}>
                {getStatusLabel(order.status)}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar detalle de la orden"
                className="bg-white/10 hover:bg-white/20 p-2 rounded-full transition"
              >
                <X size={20} aria-hidden="true" />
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
                  <p className="font-oswald text-base sm:text-lg text-neutral-500">{order.user?.full_name}</p>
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
                {order.items?.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 p-3 border rounded bg-neutral-50 text-neutral-800"
                  >
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded overflow-hidden flex-shrink-0 bg-neutral-200 text-neutral-500">
                      <img
                        src={imageSrc(item.product?.images_urls?.[0])}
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
                    {order.payments && order.payments.length > 0 && (
                      <div className="bg-white rounded-lg p-3 border border-orange-200 text-xs font-roboto space-y-2">
                        <p className="font-bold text-orange-950 uppercase font-oswald text-xs tracking-wider">
                          Comprobante registrado por el cliente
                        </p>
                        {order.payments.map((p, idx) => (
                          <div key={p.id || idx} className="border-t border-orange-100 pt-1.5 space-y-1">
                            <p className="text-neutral-700">
                              <span className="font-semibold text-black">Código / Referencia:</span>{' '}
                              <span className="font-mono bg-orange-100 px-2 py-0.5 rounded text-orange-950 font-bold text-sm">
                                {p.external_reference || 'Sin código'}
                              </span>
                            </p>
                            {p.evidence?.user_note && (
                              <p className="text-neutral-600">
                                <span className="font-semibold text-neutral-800">Estado de evidencia:</span>{' '}
                                <span className="text-emerald-700 font-medium">{p.evidence.user_note}</span>
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="font-roboto text-xs sm:text-sm text-orange-800">
                      Verifica que el número coincida con la transferencia bancaria o mensaje de WhatsApp antes de aprobar.
                    </p>
                    <button
                      onClick={() => handleUpdateStatus('PAID')}
                      disabled={loading}
                      className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white py-4 sm:py-3 font-oswald uppercase rounded-xl sm:rounded text-sm sm:text-base shadow-lg sm:shadow-none transition"
                    >
                      <CheckCircle size={18} className="inline -mt-0.5 mr-2" aria-hidden="true" />Aprobar Pago
                    </button>
                  </div>
                )}

                {order.status === 'PAID' && (
                  <div className="space-y-4">
                    {autoConfirmedDeunaPayment(order) && (
                      <p className="bg-white rounded-lg p-3 border border-emerald-200 text-xs font-roboto text-emerald-900">
                        <span className="font-bold">Pagado con Deuna · confirmado automáticamente</span>
                        {' · Ref. '}
                        <span className="font-mono">{autoConfirmedDeunaPayment(order)?.external_reference}</span>
                      </p>
                    )}
                    <input
                      type="text"
                      placeholder="Número de rastreo (ej: EC123456789)"
                      aria-label="Número de rastreo"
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
    </>
  );
};

// --- TARJETA DE ORDEN (a nivel de módulo: definida dentro del render se
// volvía a montar en cada render) ---
const CARD_STATUS_COLOR: Partial<Record<OrderStatus, string>> = {
  SHIPPED: 'bg-green-100 text-green-700 border-green-300',
  COMPLETED: 'bg-green-100 text-green-700 border-green-300',
  PAID: 'bg-blue-100 text-blue-700 border-blue-300',
  VERIFYING_PAYMENT: 'bg-orange-100 text-orange-700 border-orange-300',
  PENDING_PAYMENT: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  WAITING_PROOF: 'bg-yellow-100 text-yellow-700 border-yellow-300',
};

const CARD_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Pendiente',
  WAITING_PROOF: 'Comprobante',
  VERIFYING_PAYMENT: 'Por Revisar',
  PAID: 'Por Enviar',
  SHIPPED: 'Enviado',
  COMPLETED: 'Completado',
  CANCELLED: 'Cancelado',
};

interface OrderCardProps {
  order: Order;
  borderColor: string;
  onSelect: (order: Order) => void;
}

function OrderCard({ order, borderColor, onSelect }: OrderCardProps) {
  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onSelect(order)}
      className={`block w-full text-left bg-white border ${borderColor} rounded-lg p-4 cursor-pointer shadow-sm hover:shadow-md transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* INFO PRINCIPAL */}
        <div className="flex-grow">
          <div className="flex justify-between sm:justify-start items-center gap-2 mb-1">
            <p className="font-oswald text-sm uppercase font-bold">#{order.id.slice(0, 8)}</p>
            <span className="sm:hidden text-[10px] text-neutral-500">
              {new Date(order.created_at).toLocaleDateString('es-EC')}
            </span>
          </div>

          <p className="font-roboto text-xs text-neutral-800 font-medium">{order.user?.full_name}</p>
          <p className="font-roboto text-[10px] text-neutral-500 truncate max-w-[200px]">{order.user?.email}</p>

          <div className="mt-2 flex items-center gap-2 text-xs text-neutral-600 bg-neutral-100 w-fit px-2 py-1 rounded">
            <Package size={12} aria-hidden="true" />
            <span>{order.items?.length} items</span>
            {autoConfirmedDeunaPayment(order) && (
              <>
                <span className="text-neutral-500" aria-hidden="true">|</span>
                <span className="font-bold text-emerald-700">Deuna · automático</span>
              </>
            )}
            <span className="text-neutral-500" aria-hidden="true">|</span>
            <span className="font-bold text-black">${Number(order.total_amount).toFixed(2)}</span>
          </div>
        </div>

        {/* ESTADO Y ACCIÓN */}
        <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0 mt-2 sm:mt-0">
          <div
            className={`px-3 py-1 rounded border font-oswald text-[10px] sm:text-xs uppercase font-bold ${
              CARD_STATUS_COLOR[order.status] ?? 'bg-neutral-100 text-neutral-700 border-neutral-300'
            }`}
          >
            {CARD_STATUS_LABEL[order.status] ?? order.status}
          </div>
          <p className="font-roboto text-[10px] text-neutral-500 sm:mt-2 flex items-center gap-1">
            Ver Detalles <ArrowRight size={10} aria-hidden="true" />
          </p>
        </div>
      </div>
    </motion.button>
  );
}

// --- PÁGINA PRINCIPAL (AdminOrdersPage) ---
// El acceso de admin lo verifica app/admin/layout.tsx.
export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiJson<Order[]>(`/pedidos`)
      .then((data) => {
        if (cancelled) return;
        setOrders(data);
        setStatus('ready');
      })
      .catch((error) => {
        console.error('Error cargando órdenes:', error);
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const reload = () => {
    setStatus('loading');
    setReloadKey((k) => k + 1);
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p role="status" className="font-roboto text-neutral-500 uppercase tracking-widest animate-pulse">
          Cargando Panel...
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <ErrorState message="No pudimos cargar las órdenes." onRetry={reload} className="bg-white max-w-lg" />
      </div>
    );
  }

  const urgentOrders = orders.filter((o) => o.status === 'VERIFYING_PAYMENT');
  const paidOrders = orders.filter((o) => o.status === 'PAID');
  const otherOrders = orders.filter((o) => !['VERIFYING_PAYMENT', 'PAID'].includes(o.status));

  return (
    <div className="min-h-screen bg-neutral-50 pb-20">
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

        {orders.length === 0 && (
          <p className="font-roboto text-sm text-neutral-500 uppercase tracking-widest text-center py-20">
            Todavía no hay órdenes.
          </p>
        )}

        {/* --- SECCIÓN 1: URGENTES --- */}
        {urgentOrders.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <h2 className="font-oswald text-lg md:text-2xl uppercase mb-4 text-orange-700 flex items-center gap-2">
              <AlertTriangle size={20} aria-hidden="true" /> Requieren Atención <span className="text-xs bg-orange-200 px-2 py-0.5 rounded-full text-orange-800">{urgentOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {urgentOrders.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-orange-300" onSelect={setSelectedOrder} />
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
              <Package size={20} aria-hidden="true" /> Listas para Envío <span className="text-xs bg-blue-200 px-2 py-0.5 rounded-full text-blue-800">{paidOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {paidOrders.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-blue-300" onSelect={setSelectedOrder} />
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
            <h2 className="font-oswald text-lg md:text-2xl uppercase mb-4 text-neutral-700 flex items-center gap-2">
              <ClipboardList size={20} aria-hidden="true" /> Historial
            </h2>
            <div className="space-y-3">
              {otherOrders.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-neutral-200" onSelect={setSelectedOrder} />
              ))}
            </div>
          </motion.section>
        )}
      </div>

      {/* MODAL */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={reload}
        />
      )}
    </div>
  );
}
