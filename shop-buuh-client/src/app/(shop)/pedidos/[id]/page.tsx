'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { toast } from '@/store/toast.store';
import { motion } from 'framer-motion';
import { Clock, CheckCircle, AlertCircle, Upload, MessageCircle, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { apiFetch, apiJson, ApiError, errorMessage } from '@/lib/api';
import RequireAuth from '@/components/RequireAuth';
import ErrorState from '@/components/ErrorState';
import type { Order as BaseOrder } from '@/types/order';
import { BANK_TRANSFER } from '@/lib/payment-config';

type Order = BaseOrder;

// Datos bancarios: única fuente en lib/payment-config.ts (spec 009, Fase 0).
const BANK_INFO = {
  bank: BANK_TRANSFER.bank,
  account: BANK_TRANSFER.accountNumber,
  accountType: BANK_TRANSFER.accountType,
  holder: BANK_TRANSFER.holder,
  id: BANK_TRANSFER.holderId,
};

const STATUS_CONFIG = {
  PENDING_PAYMENT: {
    label: 'Pendiente de Pago',
    color: 'bg-yellow-50',
    border: 'border-yellow-200',
    icon: Clock,
    textColor: 'text-yellow-600',
  },
  WAITING_PROOF: {
    label: 'Comprobante Recibido',
    color: 'bg-blue-50',
    border: 'border-blue-200',
    icon: Upload,
    textColor: 'text-blue-600',
  },
  VERIFYING_PAYMENT: {
    label: 'Verificando Pago',
    color: 'bg-purple-50',
    border: 'border-purple-200',
    icon: Clock,
    textColor: 'text-purple-600',
  },
  PAID: {
    label: 'Pagado',
    color: 'bg-green-50',
    border: 'border-green-200',
    icon: CheckCircle,
    textColor: 'text-green-600',
  },
  SHIPPED: {
    label: 'Enviado',
    color: 'bg-green-50',
    border: 'border-green-200',
    icon: CheckCircle,
    textColor: 'text-green-600',
  },
  COMPLETED: {
    label: 'Completado',
    color: 'bg-green-50',
    border: 'border-green-200',
    icon: CheckCircle,
    textColor: 'text-green-600',
  },
  CANCELLED: {
    label: 'Cancelado',
    color: 'bg-red-50',
    border: 'border-red-200',
    icon: AlertCircle,
    textColor: 'text-red-600',
  },
};

export default function OrderDetailPage() {
  return (
    <RequireAuth>
      <OrderDetail />
    </RequireAuth>
  );
}

function OrderDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [order, setOrder] = useState<Order | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'not_found' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [showPaymentForm, setShowPaymentForm] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiJson<Order>(`/pedidos/${id}`)
      .then((data) => {
        if (cancelled) return;
        setOrder(data);
        // Mostrar formulario si está pendiente de pago
        setShowPaymentForm(data.status === 'PENDING_PAYMENT');
        setStatus('ready');
      })
      .catch((error) => {
        console.error('Error fetching order:', error);
        if (cancelled) return;
        const notFound = error instanceof ApiError && (error.status === 404 || error.status === 403);
        setStatus(notFound ? 'not_found' : 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  if (status === 'loading') {
    return (
      <div className="flex-grow flex flex-col">
        <div className="flex justify-center items-center flex-grow">
          <p role="status" className="font-roboto text-sm text-neutral-500 uppercase tracking-widest">Cargando...</p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex-grow flex flex-col">
        <div className="flex-grow flex items-center justify-center px-6 pt-24 pb-16">
          <ErrorState
            message="No pudimos cargar esta orden."
            onRetry={() => {
              setStatus('loading');
              setReloadKey((k) => k + 1);
            }}
          />
        </div>
      </div>
    );
  }

  if (status === 'not_found' || !order) {
    return (
      <div className="flex-grow flex flex-col">
        <div className="flex flex-col justify-center items-center flex-grow gap-4">
          <h1 className="font-roboto text-sm text-neutral-500 uppercase tracking-widest">Orden no encontrada</h1>
          <Link href="/perfil/pedidos" className="bg-black text-white px-6 py-2 font-oswald text-sm uppercase">
            Volver a Órdenes
          </Link>
        </div>
      </div>
    );
  }

  const statusConfig = STATUS_CONFIG[order.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.PENDING_PAYMENT;
  const StatusIcon = statusConfig.icon;

  return (
    <div className="flex-grow flex flex-col">

      <section className="pt-24 pb-20 px-6 md:px-12 max-w-6xl mx-auto w-full flex-grow">
        {/* ENCABEZADO */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-12">
          <div className="flex items-center justify-between mb-6 pb-6 border-b border-neutral-200">
            <div>
              <p className="font-roboto text-[10px] uppercase tracking-[0.2em] text-neutral-500 mb-2">Orden</p>
              <h1 className="font-oswald text-4xl uppercase text-black">#{order.id.slice(0, 8).toUpperCase()}</h1>
            </div>

            <div
              className={`border rounded-lg p-6 ${statusConfig.color} ${statusConfig.border}`}
            >
              <div className="flex items-center gap-3">
                <StatusIcon size={32} className={statusConfig.textColor} />
                <div>
                  <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500">Estado</p>
                  <p className={`font-oswald text-xl uppercase ${statusConfig.textColor}`}>{statusConfig.label}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="border border-neutral-200 rounded p-4">
              <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 mb-1">Fecha</p>
              <p className="font-oswald text-lg text-neutral-500">{new Date(order.created_at).toLocaleDateString('es-EC')}</p>
            </div>
            <div className="border border-neutral-200 rounded p-4">
              <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 mb-1">Total</p>
              {/* ✅ CORREGIDO: Number primero, toFixed después */}
              <p className="font-oswald text-lg text-neutral-500">${Number(order.total_amount).toFixed(2)}</p>
            </div>
            <div className="border border-neutral-200 rounded p-4">
              <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 mb-1">Seguimiento</p>
              <p className="font-oswald text-lg text-neutral-500">{order.tracking_number || 'Pendiente'}</p>
            </div>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* PRODUCTOS Y DIRECCIÓN */}
          <div className="lg:col-span-2 space-y-12">
            {/* PRODUCTOS */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="border border-neutral-200 rounded-lg p-8"
            >
              <h2 className="font-oswald text-2xl uppercase mb-6 text-black">Productos ({order.items.length})</h2>
              <div className="space-y-4">
                {order.items.map((item) => (
                  <div key={item.id} className="flex gap-4 pb-4 border-b border-neutral-100 last:border-0">
                    <div className="w-20 h-20 bg-neutral-100 rounded-sm overflow-hidden flex-shrink-0">
                      <img
                        src={item.product?.images_urls?.[0] || '/placeholder.jpg'}
                        alt={item.product?.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-grow">
                      <h3 className="font-oswald text-sm uppercase">{item.product?.name}</h3>
                      <p className="font-roboto text-xs text-neutral-500">{item.product?.brand}</p>
                      {/* ✅ CORREGIDO: Cálculo unitario */}
                      <p className="font-roboto text-xs text-neutral-500 mt-2">
                        ${Number(item.price_at_moment).toFixed(2)} × {item.quantity}
                      </p>
                    </div>
                    <div className="text-right">
                      {/* ✅ CORREGIDO: Cálculo total por ítem */}
                      <p className="font-oswald font-bold">${(Number(item.price_at_moment) * item.quantity).toFixed(2)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* DIRECCIÓN DE ENVÍO */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="border border-neutral-200 rounded-lg p-8"
            >
              <h2 className="font-oswald text-2xl uppercase mb-6 text-black">Dirección de Envío</h2>
              <div className="space-y-3">
                <div>
                  <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500">Nombre</p>
                  <p className="font-oswald text-lg text-neutral-500">{order.shipping_address_snapshot.full_name}</p>
                </div>
                <div>
                  <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500">Dirección</p>
                  <p className="font-oswald text-lg text-neutral-500">{order.shipping_address_snapshot.street_address}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500">Provincia</p>
                    <p className="font-oswald text-neutral-500">{order.shipping_address_snapshot.province}</p>
                  </div>
                  <div>
                    <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500">Ciudad</p>
                    <p className="font-oswald text-neutral-500">{order.shipping_address_snapshot.city}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500">Email</p>
                    <p className="font-oswald text-neutral-500">{order.shipping_address_snapshot.email}</p>
                  </div>
                  <div>
                    <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500">Teléfono</p>
                    <p className="font-oswald text-neutral-500">{order.shipping_address_snapshot.phone}</p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* FORMULARIO DE PAGO (Si está pendiente) */}
            {showPaymentForm && (
              <PaymentForm
                orderId={order.id}
                orderTotal={Number(order.total_amount)}
                shortId={order.id.slice(0, 8).toUpperCase()}
                onSuccess={() => {
                  setShowPaymentForm(false);
                  window.location.reload();
                }}
              />
            )}
          </div>

          {/* RESUMEN Y DATOS BANCARIOS */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="space-y-8"
          >
            {/* CTA DE PAGO (Deuna o transferencia) — spec 009, Fase 0 */}
            {(order.status === 'PENDING_PAYMENT' || order.status === 'WAITING_PROOF') && (
              <Link
                href={`/pedidos/${order.id}/pagar`}
                className="flex items-center justify-center gap-2 w-full bg-brand text-white py-4 font-roboto text-xs font-bold uppercase tracking-[0.2em] hover:bg-brand-dark transition"
              >
                Pagar con Deuna o transferencia
              </Link>
            )}

            {/* RESUMEN FINANCIERO */}
            <div className="border border-neutral-200 rounded-lg p-8 bg-neutral-50/50 h-fit">
              <h3 className="font-oswald text-xl uppercase mb-6 pb-4 border-b border-neutral-200 text-black">Resumen</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between font-roboto">
                  <span className="text-neutral-600">Subtotal</span>
                  {/* ✅ CORREGIDO */}
                  <span className="text-neutral-500">${Number(order.subtotal).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-roboto">
                  <span className="text-neutral-600">Envío</span>
                  {/* ✅ CORREGIDO */}
                  <span className="text-green-600 font-bold">${Number(order.shipping_cost).toFixed(2)}</span>
                </div>
                <div className="border-t border-neutral-200 pt-3 mt-3 flex justify-between font-oswald text-lg">
                  <span>Total</span>
                  {/* ✅ CORREGIDO */}
                  <span>${Number(order.total_amount).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* DATOS BANCARIOS (si está pendiente de pago) */}
            {order.status === 'PENDING_PAYMENT' && (
              <div className="border-2 border-yellow-300 rounded-lg p-6 bg-yellow-50">
                <h3 className="font-oswald text-lg uppercase mb-4 text-yellow-800">Datos para Transferencia</h3>
                <div className="space-y-3 font-roboto text-sm">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-yellow-700">Banco</p>
                    <p className="font-bold text-yellow-900">{BANK_INFO.bank}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-yellow-700">Tipo de Cuenta</p>
                    <p className="font-bold text-yellow-900">{BANK_INFO.accountType}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-yellow-700">Número de Cuenta</p>
                    <p className="font-bold text-yellow-900 font-mono">{BANK_INFO.account}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-yellow-700">Titular</p>
                    <p className="font-bold text-yellow-900">{BANK_INFO.holder}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-yellow-700">Cédula</p>
                    <p className="font-bold text-yellow-900 font-mono">{BANK_INFO.id}</p>
                  </div>
                  <div className="bg-white rounded p-3 mt-4">
                    <p className="text-[10px] uppercase tracking-widest text-yellow-700">Monto</p>
                    {/* ✅ CORREGIDO */}
                    <p className="font-oswald text-2xl text-yellow-900">${Number(order.total_amount).toFixed(2)}</p>
                  </div>
                </div>

                <div className="mt-6 p-4 bg-white border border-yellow-200 rounded">
                  <p className="font-roboto text-[11px] text-yellow-800 leading-relaxed">
                    <strong>Importante:</strong> Realiza la transferencia y luego sube el comprobante. Si no subes el comprobante ahora, podrás hacerlo después desde tu perfil en &ldquo;Mis Órdenes&rdquo;.
                  </p>
                </div>
              </div>
            )}

            {/* PASOS */}
            {order.status === 'PENDING_PAYMENT' && (
              <div className="border border-neutral-200 rounded-lg p-6">
                <h3 className="font-oswald text-lg uppercase mb-4">Pasos</h3>
                <ol className="space-y-3 font-roboto text-sm">
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-black text-white rounded-full flex items-center justify-center text-xs font-bold">1</span>
                    <span>Realiza la transferencia bancaria</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-black text-white rounded-full flex items-center justify-center text-xs font-bold">2</span>
                    <span>Captura o descarga el comprobante</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-black text-white rounded-full flex items-center justify-center text-xs font-bold">3</span>
                    <span>Sube el comprobante abajo</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-black text-white rounded-full flex items-center justify-center text-xs font-bold">4</span>
                    <span>Espera la confirmación del admin</span>
                  </li>
                </ol>
              </div>
            )}
          </motion.div>
        </div>
      </section>

    </div>
  );
}

// COMPONENTE DE PAGO
function PaymentForm({
  orderId,
  orderTotal,
  shortId,
  onSuccess,
}: {
  orderId: string;
  orderTotal: number;
  shortId: string;
  onSuccess: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [transactionCode, setTransactionCode] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && !transactionCode.trim()) {
      toast.error('Por favor ingresa el número o referencia de tu comprobante');
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      if (file) {
        formData.append('file', file);
      }
      if (transactionCode.trim()) {
        formData.append('transaction_code', transactionCode.trim());
      }

      const res = await apiFetch(`/pagos/subir-comprobante/${orderId}`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.message || 'Error al registrar comprobante');
      }

      toast.success('¡Comprobante recibido! Validaremos tu pago en las próximas horas.');
      onSuccess();
    } catch (error) {
      toast.error(errorMessage(error, 'Error al registrar comprobante'));
    } finally {
      setLoading(false);
    }
  };

  const waText = encodeURIComponent(
    `Hola Buuh! 👋 Acabo de realizar el pago de mi orden #${shortId} por $${orderTotal.toFixed(
      2
    )}.${transactionCode.trim() ? ` Referencia de comprobante: ${transactionCode.trim()}.` : ''} Adjunto mi comprobante de pago.`
  );
  const waUrl = `https://wa.me/593993447232?text=${waText}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="border-2 border-green-300 rounded-lg p-6 md:p-8 bg-green-50/70 space-y-6"
    >
      <div>
        <h2 className="font-oswald text-2xl uppercase mb-2 text-green-950">Confirmar Pago</h2>
        <p className="font-roboto text-xs text-green-900 leading-relaxed">
          Envíanos tu comprobante por WhatsApp e ingresa tu número de transacción o referencia para procesar tu orden.
        </p>
      </div>

      {/* WHATSAPP CTA */}
      <div className="bg-white rounded-lg p-4 border border-green-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div>
          <p className="font-oswald text-sm uppercase text-black">Envía la foto de tu comprobante</p>
          <p className="font-roboto text-xs text-neutral-600">WhatsApp oficial: +593 99 344 7232</p>
        </div>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#20ba5a] text-white px-4 py-2.5 rounded font-roboto text-xs font-bold uppercase tracking-wider transition whitespace-nowrap"
        >
          <MessageCircle size={16} />
          Enviar a WhatsApp
          <ExternalLink size={14} />
        </a>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="inline-transaction-code" className="block font-roboto text-[11px] font-bold uppercase tracking-widest text-green-900 mb-2">
            Número o Referencia del Comprobante *
          </label>
          <input
            id="inline-transaction-code"
            type="text"
            required={!file}
            value={transactionCode}
            onChange={(e) => setTransactionCode(e.target.value)}
            placeholder="Ej: TRF2026... o número de transacción"
            className="w-full border border-green-300 bg-white px-4 py-3 rounded font-roboto text-sm focus:outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600"
          />
        </div>

        <div>
          <label htmlFor="inline-proof-file" className="block font-roboto text-[10px] uppercase tracking-widest text-green-800 mb-2">
            Adjuntar foto de comprobante (Opcional)
          </label>
          <input
            id="inline-proof-file"
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="block w-full text-xs
              file:mr-4 file:py-2 file:px-4
              file:rounded file:border-0
              file:text-xs file:font-semibold
              file:bg-green-600 file:text-white
              hover:file:bg-green-700"
          />
        </div>

        {preview && (
          <div>
            <p className="font-roboto text-[10px] uppercase tracking-widest text-green-700 mb-2">Vista Previa</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Comprobante" className="w-full h-48 object-contain bg-white rounded border border-green-200" />
          </div>
        )}

        <button
          type="submit"
          disabled={(!file && !transactionCode.trim()) || loading}
          className="w-full bg-green-700 text-white py-3.5 font-oswald text-sm uppercase tracking-wider hover:bg-green-800 disabled:opacity-50 transition rounded shadow"
        >
          {loading ? 'Registrando...' : 'Registrar Pago'}
        </button>
      </form>
    </motion.div>
  );
}