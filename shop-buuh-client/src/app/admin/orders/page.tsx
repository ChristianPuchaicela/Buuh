'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { toast } from '@/store/toast.store';
import { apiJson, errorMessage } from '@/lib/api';
import ErrorState from '@/components/ErrorState';
import { autoConfirmedDeunaPayment, CANCELLATION_LABELS, refundPayment, type Order, type OrderStatus } from '@/types/order';
import {
  hasWarnings,
  pendingManualPayment,
  refundPendingOrders,
  shortOrderId,
  verificationWarnings,
  type VerificationWarnings,
} from '@/lib/order-warnings';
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
  RotateCcw,
  XCircle,
} from 'lucide-react';

// --- COMPONENTE MODAL (Responsive Mejorado) ---
interface OrderDetailProps {
  order: Order;
  /** Listado completo: para los avisos de comprobante repetido y prendas en disputa. */
  allOrders: Order[];
  onClose: () => void;
  onStatusChange: () => void;
}

const OrderDetailModal: React.FC<OrderDetailProps> = ({
  order,
  allOrders,
  onClose,
  onStatusChange,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Foco atrapado, Escape para cerrar y foco de vuelta a la tarjeta (spec 012).
  useDialog({ open: true, containerRef: dialogRef, onClose });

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
      case 'CANCELLED':
        return 'bg-red-100 text-red-800 border-red-300';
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
                      {typeof item.product?.stock === 'number' && (
                        <p className={`font-roboto text-[11px] mt-0.5 ${item.product.stock < item.quantity && !order.stock_reserved ? 'text-red-700 font-bold' : 'text-neutral-500'}`}>
                          Stock actual: {item.product.stock}
                          {order.stock_reserved ? ' (ya descontado por este pedido)' : ''}
                        </p>
                      )}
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

            {/* ACCIONES según el estado (máquina de estados, spec 014) */}
            <OrderActions order={order} allOrders={allOrders} onDone={() => { onStatusChange(); onClose(); }} />
          </div>
        </motion.div>
      </motion.div>
    </>
  );
};

// --- ACCIONES DEL PEDIDO (spec 014) ---
// Cada botón corresponde a una transición de la máquina de estados del
// backend. Los errores (p. ej. 409 si otro admin ya lo revisó) se muestran
// con el mensaje del backend.

function WarningBadge({ tone, children }: { tone: 'red' | 'amber'; children: React.ReactNode }) {
  const color = tone === 'red' ? 'bg-red-100 text-red-800 border-red-200' : 'bg-amber-100 text-amber-900 border-amber-200';
  return (
    <li className={`inline-flex items-center gap-1 border rounded px-2 py-0.5 font-roboto text-[10px] font-bold uppercase tracking-wide ${color}`}>
      <AlertTriangle size={10} aria-hidden="true" />
      {children}
    </li>
  );
}

async function send(path: string, method: 'PATCH' | 'POST', body: unknown) {
  return apiJson<{ outcome?: string; message?: string }>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Nota o motivo del admin (máx. 500, como el backend). */
function NoteField({ label, value, onChange, required = false, help }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  help?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-roboto text-xs font-bold text-neutral-800 mb-1">
        {label}{required ? ' *' : ' (opcional)'}
      </label>
      {help && <p id={`${id}-ayuda`} className="font-roboto text-[11px] text-neutral-600 mb-1">{help}</p>}
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={500}
        rows={3}
        required={required}
        aria-describedby={help ? `${id}-ayuda` : undefined}
        className="w-full border border-neutral-300 rounded px-3 py-2 font-roboto text-sm focus:outline-none focus:ring-2 focus:ring-black"
      />
    </div>
  );
}

function OrderActions({ order, allOrders, onDone }: { order: Order; allOrders: Order[]; onDone: () => void }) {
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'idle' | 'reject' | 'cancel' | 'confirmApprove'>('idle');
  const [note, setNote] = useState('');
  const [trackingInput, setTrackingInput] = useState('');

  const payment = pendingManualPayment(order);
  const refund = refundPayment(order);
  const warnings = order.status === 'VERIFYING_PAYMENT' ? verificationWarnings(order, allOrders) : null;

  const run = async (action: () => Promise<{ outcome?: string; message?: string }>, success: string) => {
    setLoading(true);
    try {
      const result = await action();
      if (result?.outcome === 'OUT_OF_STOCK') toast.info(result.message ?? 'La prenda ya no estaba disponible: reembolso pendiente');
      else toast.success(result?.message ?? success);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error, 'No se pudo actualizar la orden'));
    } finally {
      setLoading(false);
    }
  };

  const approve = () =>
    payment && run(() => send(`/pagos/verificar/${payment.id}`, 'PATCH', { is_approved: true }), 'Pago aprobado');
  const reject = () =>
    payment &&
    run(() => send(`/pagos/verificar/${payment.id}`, 'PATCH', { is_approved: false, admin_note: note.trim() }), 'Pago rechazado');
  const cancel = () =>
    run(() => send(`/pedidos/${order.id}/cancelar`, 'POST', note.trim() ? { note: note.trim() } : {}), 'Pedido cancelado');
  const ship = () =>
    run(() => send(`/pedidos/${order.id}/estado`, 'PATCH', { status: 'SHIPPED', tracking_number: trackingInput.trim() }), 'Pedido enviado');
  const complete = () =>
    run(() => send(`/pedidos/${order.id}/estado`, 'PATCH', { status: 'COMPLETED' }), 'Pedido completado');
  const markRefunded = () =>
    refund &&
    run(() => send(`/pagos/${refund.id}/reembolsado`, 'PATCH', note.trim() ? { note: note.trim() } : {}), 'Reembolso registrado');

  const box = 'border-2 rounded-lg p-4 sm:p-6 space-y-4';
  const primary = 'w-full disabled:opacity-50 text-white py-4 sm:py-3 font-oswald uppercase rounded-xl sm:rounded text-sm sm:text-base transition flex items-center justify-center gap-2';
  const secondary = 'w-full border-2 py-3 font-oswald uppercase rounded-xl sm:rounded text-sm transition disabled:opacity-50';

  if (order.status === 'VERIFYING_PAYMENT' && warnings) {
    return (
      <div className={`${box} border-orange-300 bg-orange-50`}>
        <h3 className="font-oswald text-lg sm:text-xl uppercase text-orange-900">Revisar pago</h3>

        {payment ? (
          <div className="bg-white rounded-lg p-3 border border-orange-200 text-xs font-roboto space-y-1">
            <p className="text-neutral-700">
              <span className="font-semibold text-black">Número de comprobante:</span>{' '}
              <span className="font-mono bg-orange-100 px-2 py-0.5 rounded text-orange-950 font-bold text-sm">
                {payment.external_reference || 'Sin código'}
              </span>
            </p>
            {payment.created_at && (
              <p className="text-neutral-600">Registrado el {new Date(payment.created_at).toLocaleString('es-EC')}</p>
            )}
          </div>
        ) : (
          <p className="font-roboto text-sm text-red-800">Este pedido no tiene un pago pendiente de revisión.</p>
        )}

        {hasWarnings(warnings) && (
          <ul className="space-y-2 font-roboto text-xs" aria-label="Avisos">
            {warnings.unavailable.length > 0 && (
              <li className="p-3 rounded bg-red-100 text-red-900">
                <strong>Prenda ya vendida:</strong> {warnings.unavailable.map((i) => i.product?.name).join(', ')}. Si apruebas,
                el pedido se cancela y el pago queda como reembolso pendiente.
              </li>
            )}
            {warnings.duplicateReferenceOrderIds.length > 0 && (
              <li className="p-3 rounded bg-red-100 text-red-900">
                <strong>Comprobante repetido</strong> en {warnings.duplicateReferenceOrderIds.map((id) => `#${shortOrderId(id)}`).join(', ')}.
                Revisa que no sea el mismo pago usado dos veces.
              </li>
            )}
            {warnings.competingOrders.map(({ order: other, registeredFirst }) => (
              <li key={other.id} className="p-3 rounded bg-amber-100 text-amber-900">
                <strong>#{shortOrderId(other.id)}</strong> también está en verificación con la misma prenda
                {registeredFirst ? ' y registró su pago antes que este.' : '; este pedido registró su pago primero.'}
              </li>
            ))}
            {warnings.stale && (
              <li className="p-3 rounded bg-amber-100 text-amber-900">Lleva más de 24 horas esperando la revisión.</li>
            )}
          </ul>
        )}

        <p className="font-roboto text-xs sm:text-sm text-orange-900">
          Confirma en tu banco o en la app Deuna que el dinero llegó antes de aprobar. El número de comprobante por sí solo no prueba el pago.
        </p>

        {mode === 'reject' ? (
          <div className="space-y-3">
            <NoteField
              label="Motivo del rechazo"
              required
              value={note}
              onChange={setNote}
              help="El cliente lo verá en su pedido. Ej.: No recibimos la transferencia."
            />
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setMode('idle')} disabled={loading} className={`${secondary} border-neutral-300 hover:bg-neutral-100`}>
                Volver
              </button>
              <button type="button" onClick={reject} disabled={loading || !note.trim()} className={`${primary} bg-red-600 hover:bg-red-700`}>
                <XCircle size={18} aria-hidden="true" /> Rechazar y cancelar
              </button>
            </div>
          </div>
        ) : mode === 'confirmApprove' ? (
          <div className="space-y-3" role="alert">
            <p className="font-roboto text-sm text-red-900 font-bold">
              La prenda ya no está disponible. Si el dinero llegó, al aprobar el pedido se cancela y queda un reembolso pendiente.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setMode('idle')} disabled={loading} className={`${secondary} border-neutral-300 hover:bg-neutral-100`}>
                Volver
              </button>
              <button type="button" onClick={approve} disabled={loading} className={`${primary} bg-green-700 hover:bg-green-800`}>
                Aprobar igual
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => (warnings.unavailable.length > 0 ? setMode('confirmApprove') : approve())}
              disabled={loading || !payment}
              className={`${primary} bg-green-600 hover:bg-green-700`}
            >
              <CheckCircle size={18} aria-hidden="true" /> Aprobar pago
            </button>
            <button
              type="button"
              onClick={() => setMode('reject')}
              disabled={loading || !payment}
              className={`${secondary} border-red-300 text-red-700 hover:bg-red-50`}
            >
              Rechazar pago
            </button>
          </div>
        )}
      </div>
    );
  }

  if (order.status === 'PENDING_PAYMENT') {
    return (
      <div className={`${box} border-neutral-300 bg-neutral-50`}>
        <h3 className="font-oswald text-lg uppercase text-black">Sin pagar</h3>
        <p className="font-roboto text-xs text-neutral-700">
          El cliente todavía no registró su pago. Si no lo hace, el pedido se cancela solo a las 24 horas. No retiene prendas.
        </p>
        {mode === 'cancel' ? (
          <div className="space-y-3">
            <NoteField label="Nota para el cliente" value={note} onChange={setNote} />
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setMode('idle')} disabled={loading} className={`${secondary} border-neutral-300 hover:bg-neutral-100`}>
                Volver
              </button>
              <button type="button" onClick={cancel} disabled={loading} className={`${primary} bg-red-600 hover:bg-red-700`}>
                Cancelar pedido
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setMode('cancel')} className={`${secondary} border-red-300 text-red-700 hover:bg-red-50`}>
            Cancelar pedido
          </button>
        )}
      </div>
    );
  }

  if (order.status === 'PAID') {
    return (
      <div className={`${box} border-blue-300 bg-blue-50`}>
        <h3 className="font-oswald text-lg sm:text-xl uppercase text-blue-900">Listo para enviar</h3>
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
          className="w-full border border-blue-300 px-4 py-3 rounded font-roboto text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button type="button" onClick={ship} disabled={loading || !trackingInput.trim()} className={`${primary} bg-blue-600 hover:bg-blue-700`}>
          <Truck size={18} aria-hidden="true" /> Marcar como enviado
        </button>
      </div>
    );
  }

  if (order.status === 'SHIPPED') {
    return (
      <div className={`${box} border-green-300 bg-green-50`}>
        <h3 className="font-oswald text-lg uppercase text-green-900">En camino</h3>
        <button type="button" onClick={complete} disabled={loading} className={`${primary} bg-green-700 hover:bg-green-800`}>
          <CheckCircle size={18} aria-hidden="true" /> Marcar como entregado
        </button>
      </div>
    );
  }

  if (order.status === 'CANCELLED') {
    return (
      <div className={`${box} border-red-200 bg-red-50`}>
        <h3 className="font-oswald text-lg uppercase text-red-900">
          {order.cancellation_reason ? CANCELLATION_LABELS[order.cancellation_reason] : 'Cancelado'}
        </h3>
        {order.cancellation_note && <p className="font-roboto text-sm text-red-900">Motivo: {order.cancellation_note}</p>}
        {order.cancelled_at && (
          <p className="font-roboto text-xs text-red-800">Cancelado el {new Date(order.cancelled_at).toLocaleString('es-EC')}</p>
        )}

        {refund?.status === 'REFUND_PENDING' && (
          <div className="bg-white rounded-lg p-4 border border-red-200 space-y-3">
            <p className="font-roboto text-sm text-red-900">
              <strong>Reembolso pendiente de ${Number(refund.amount).toFixed(2)}</strong>
              {refund.external_reference ? ` · Ref. ${refund.external_reference}` : ''}. Devuelve el dinero al cliente y márcalo aquí.
            </p>
            <NoteField label="Nota del reembolso" value={note} onChange={setNote} help="Ej.: Transferido a Banco Guayaquil el 28/09." />
            <button type="button" onClick={markRefunded} disabled={loading} className={`${primary} bg-red-700 hover:bg-red-800`}>
              <RotateCcw size={18} aria-hidden="true" /> Marcar reembolsado
            </button>
          </div>
        )}
        {refund?.status === 'REFUNDED' && (
          <p className="font-roboto text-sm text-red-900">
            <strong>Reembolsado</strong>
            {refund.refunded_at ? ` el ${new Date(refund.refunded_at).toLocaleString('es-EC')}` : ''}
            {refund.admin_note ? ` · ${refund.admin_note}` : ''}
          </p>
        )}
      </div>
    );
  }

  return null;
}

// --- TARJETA DE ORDEN (a nivel de módulo: definida dentro del render se
// volvía a montar en cada render) ---
const CARD_STATUS_COLOR: Partial<Record<OrderStatus, string>> = {
  SHIPPED: 'bg-green-100 text-green-700 border-green-300',
  COMPLETED: 'bg-green-100 text-green-700 border-green-300',
  PAID: 'bg-blue-100 text-blue-700 border-blue-300',
  VERIFYING_PAYMENT: 'bg-orange-100 text-orange-700 border-orange-300',
  PENDING_PAYMENT: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  WAITING_PROOF: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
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
  /** Avisos de un pedido en verificación (spec 014). */
  warnings?: VerificationWarnings;
}

function OrderCard({ order, borderColor, onSelect, warnings }: OrderCardProps) {
  const refund = refundPayment(order);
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

          {warnings && hasWarnings(warnings) && (
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Avisos">
              {warnings.unavailable.length > 0 && <WarningBadge tone="red">Prenda ya vendida</WarningBadge>}
              {warnings.duplicateReferenceOrderIds.length > 0 && <WarningBadge tone="red">Comprobante repetido</WarningBadge>}
              {warnings.competingOrders.length > 0 && <WarningBadge tone="amber">Otra orden con la misma prenda</WarningBadge>}
              {warnings.stale && <WarningBadge tone="amber">Más de 24 h esperando</WarningBadge>}
            </ul>
          )}
          {order.status === 'CANCELLED' && order.cancellation_reason && (
            <p className="mt-2 font-roboto text-[11px] text-red-800">
              {CANCELLATION_LABELS[order.cancellation_reason]}
              {refund?.status === 'REFUND_PENDING' && ' · Reembolso pendiente'}
              {refund?.status === 'REFUNDED' && ' · Reembolsado'}
            </p>
          )}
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
interface HistoryPage {
  data: Order[];
  total: number;
  page: number;
  totalPages: number;
}

// Panel sin descargar todo el historial (spec 016): el trabajo abierto llega
// completo (GET /pedidos?vista=pendientes) y el historial cerrado, por páginas.
export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [history, setHistory] = useState<Order[]>([]);
  const [historyPage, setHistoryPage] = useState<{ page: number; totalPages: number; total: number }>({ page: 0, totalPages: 1, total: 0 });
  const [loadingMore, setLoadingMore] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiJson<Order[]>(`/pedidos?vista=pendientes`),
      apiJson<HistoryPage>(`/pedidos?vista=historial&page=1&limit=20`),
    ])
      .then(([open, firstPage]) => {
        if (cancelled) return;
        setOrders(open);
        setHistory(firstPage.data);
        setHistoryPage({ page: firstPage.page, totalPages: firstPage.totalPages, total: firstPage.total });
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

  const loadMoreHistory = async () => {
    setLoadingMore(true);
    try {
      const next = await apiJson<HistoryPage>(`/pedidos?vista=historial&page=${historyPage.page + 1}&limit=20`);
      setHistory((prev) => [...prev, ...next.data.filter((o) => !prev.some((p) => p.id === o.id))]);
      setHistoryPage({ page: next.page, totalPages: next.totalPages, total: next.total });
    } catch (error) {
      toast.error(errorMessage(error, 'No se pudo cargar más historial'));
    } finally {
      setLoadingMore(false);
    }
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

  // Por revisar, en orden de llegada del comprobante: el primero en registrar
  // su pago es el primero en revisarse (spec 014).
  const registeredAt = (o: Order) => new Date(pendingManualPayment(o)?.created_at ?? o.created_at).getTime();
  const urgentOrders = orders.filter((o) => o.status === 'VERIFYING_PAYMENT').sort((a, b) => registeredAt(a) - registeredAt(b));
  const refundOrders = refundPendingOrders(orders);
  const paidOrders = orders.filter((o) => o.status === 'PAID');
  // En curso: sin pagar y enviados (el resto del trabajo abierto tiene su sección).
  const inProgressOrders = orders.filter(
    (o) => !['VERIFYING_PAYMENT', 'PAID'].includes(o.status) && !refundOrders.includes(o),
  );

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
            Abiertas: {orders.length} · Historial: {historyPage.total}
          </div>
        </motion.div>

        {orders.length === 0 && history.length === 0 && (
          <p className="font-roboto text-sm text-neutral-500 uppercase tracking-widest text-center py-20">
            Todavía no hay órdenes.
          </p>
        )}

        {/* --- REEMBOLSOS PENDIENTES (spec 014) --- */}
        {refundOrders.length > 0 && (
          <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <h2 className="font-oswald text-lg md:text-2xl uppercase mb-4 text-red-700 flex items-center gap-2">
              <RotateCcw size={20} aria-hidden="true" /> Reembolsos pendientes{' '}
              <span className="text-xs bg-red-200 px-2 py-0.5 rounded-full text-red-800">{refundOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {refundOrders.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-red-300" onSelect={setSelectedOrder} />
              ))}
            </div>
          </motion.section>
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
                <OrderCard
                  key={order.id}
                  order={order}
                  borderColor="border-orange-300"
                  onSelect={setSelectedOrder}
                  warnings={verificationWarnings(order, orders)}
                />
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

        {/* --- SECCIÓN 3: EN CURSO (sin pagar y enviados) --- */}
        {inProgressOrders.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mb-8"
          >
            <h2 className="font-oswald text-lg md:text-2xl uppercase mb-4 text-neutral-700 flex items-center gap-2">
              <Truck size={20} aria-hidden="true" /> En curso{' '}
              <span className="text-xs bg-neutral-200 px-2 py-0.5 rounded-full text-neutral-700">{inProgressOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {inProgressOrders.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-neutral-200" onSelect={setSelectedOrder} />
              ))}
            </div>
          </motion.section>
        )}

        {/* --- SECCIÓN 4: HISTORIAL (paginado) --- */}
        {history.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <h2 className="font-oswald text-lg md:text-2xl uppercase mb-4 text-neutral-700 flex items-center gap-2">
              <ClipboardList size={20} aria-hidden="true" /> Historial{' '}
              <span className="text-xs bg-neutral-200 px-2 py-0.5 rounded-full text-neutral-700">{historyPage.total}</span>
            </h2>
            <div className="space-y-3">
              {history.map((order) => (
                <OrderCard key={order.id} order={order} borderColor="border-neutral-200" onSelect={setSelectedOrder} />
              ))}
            </div>
            {historyPage.page < historyPage.totalPages && (
              <button
                type="button"
                onClick={loadMoreHistory}
                disabled={loadingMore}
                className="mt-6 w-full border-2 border-neutral-300 py-3 rounded font-oswald uppercase text-sm hover:bg-white disabled:opacity-50"
              >
                {loadingMore ? 'Cargando...' : `Cargar más (${history.length} de ${historyPage.total})`}
              </button>
            )}
          </motion.section>
        )}
      </div>

      {/* MODAL */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          allOrders={orders}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={reload}
        />
      )}
    </div>
  );
}
