'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ChevronRight, Clock, CheckCircle, ShoppingBag, XCircle } from 'lucide-react';
import RequireAuth from '@/components/RequireAuth';
import ErrorState from '@/components/ErrorState';
import { apiJson } from '@/lib/api';
import { CANCELLATION_LABELS, refundPayment, type Order, type OrderStatus } from '@/types/order';

import { imageSrc } from '@/lib/image-src';
const STATUS_COLOR: Partial<Record<OrderStatus, string>> = {
  SHIPPED: 'bg-green-50 border-green-200',
  COMPLETED: 'bg-green-50 border-green-200',
  PAID: 'bg-blue-50 border-blue-200',
  PENDING_PAYMENT: 'bg-yellow-50 border-yellow-200',
  WAITING_PROOF: 'bg-yellow-50 border-yellow-200',
  VERIFYING_PAYMENT: 'bg-purple-50 border-purple-200',
  CANCELLED: 'bg-red-50 border-red-200',
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Pendiente de Pago',
  WAITING_PROOF: 'Comprobante Recibido',
  VERIFYING_PAYMENT: 'Verificando Pago',
  PAID: 'Pagado',
  SHIPPED: 'Enviado',
  COMPLETED: 'Completado',
  CANCELLED: 'Cancelado',
};

export default function MyOrdersPage() {
  return (
    <RequireAuth>
      <MyOrders />
    </RequireAuth>
  );
}

function MyOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiJson<Order[]>(`/pedidos/mis-pedidos`)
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

  const retry = () => {
    setStatus('loading');
    setReloadKey((k) => k + 1);
  };

  return (
    <div className="flex-grow flex flex-col">

      <section className="pt-24 pb-20 px-6 md:px-12 max-w-5xl mx-auto w-full flex-grow">
        <h1 className="font-oswald text-4xl uppercase mb-3">Mis Órdenes</h1>

        {status === 'loading' && (
          <p role="status" className="font-roboto text-sm text-neutral-500 uppercase tracking-widest py-20 text-center animate-pulse">
            Cargando...
          </p>
        )}

        {status === 'error' && <ErrorState message="No pudimos cargar tus órdenes." onRetry={retry} className="mt-8" />}

        {status === 'ready' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <p className="font-roboto text-sm text-neutral-500 mb-12 uppercase tracking-widest">
              {orders.length} {orders.length === 1 ? 'orden' : 'órdenes'} en total
            </p>

            {orders.length === 0 ? (
              <div className="text-center py-20">
                <ShoppingBag size={56} strokeWidth={1} className="mx-auto mb-4 text-neutral-300" aria-hidden="true" />
                <p className="font-roboto text-lg text-neutral-600 mb-8">Aún no has realizado ninguna compra</p>
                <Link
                  href="/productos"
                  className="inline-block bg-black text-white px-8 py-3 font-oswald text-sm uppercase hover:bg-neutral-800 transition"
                >
                  Explorar Productos
                </Link>
              </div>
            ) : (
              <ul className="space-y-4">
                {orders.map((order, idx) => {
                  const shortId = order.id.slice(0, 8).toUpperCase();
                  const pending = ['PENDING_PAYMENT', 'WAITING_PROOF', 'VERIFYING_PAYMENT'].includes(order.status);
                  const cancelled = order.status === 'CANCELLED';
                  const refund = refundPayment(order);
                  return (
                    <motion.li
                      key={order.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.1 }}
                    >
                      {/* Enlace real: navegable con teclado y anunciado como enlace */}
                      <Link
                        href={`/pedidos/${order.id}`}
                        className={`group block border rounded-lg p-6 transition hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                          STATUS_COLOR[order.status] ?? 'bg-neutral-50 border-neutral-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4 mb-4">
                          <div className="flex-grow">
                            <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 mb-1">
                              Orden #{shortId}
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
                              {cancelled ? (
                                <XCircle size={16} className="text-red-700" aria-hidden="true" />
                              ) : pending ? (
                                <Clock size={16} className="text-yellow-700" aria-hidden="true" />
                              ) : (
                                <CheckCircle size={16} className="text-green-700" aria-hidden="true" />
                              )}
                              <p className="font-oswald text-sm uppercase font-bold">{STATUS_LABEL[order.status] ?? order.status}</p>
                            </div>
                            <p className="font-oswald text-2xl font-bold text-neutral-900">
                              ${Number(order.total_amount).toFixed(2)}
                            </p>
                          </div>
                        </div>

                        {/* PRODUCTOS PREVIEW */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                          {order.items?.slice(0, 3).map((item) => (
                            <div key={item.id} className="relative w-full aspect-square rounded overflow-hidden bg-neutral-100">
                              {/* eslint-disable-next-line @next/next/no-img-element -- migración a next/image fuera de esta spec */}
                              <img
                                src={imageSrc(item.product?.images_urls?.[0])}
                                alt={item.product?.name ?? ''}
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
                              <p className="font-oswald text-sm font-bold text-neutral-500">+{order.items.length - 3}</p>
                            </div>
                          )}
                        </div>

                        {/* INFO FOOTER */}
                        <div className="flex items-center justify-between pt-4 border-t border-neutral-300/50">
                          <div className="flex flex-col gap-2">
                            {cancelled && order.cancellation_reason && (
                              <p className="font-roboto text-xs text-red-800">
                                {CANCELLATION_LABELS[order.cancellation_reason]}
                                {refund?.status === 'REFUND_PENDING' && ' · Reembolso pendiente'}
                                {refund?.status === 'REFUNDED' && ' · Reembolsado'}
                              </p>
                            )}
                            {order.tracking_number && (
                              <div>
                                <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-600 mb-1">Rastreo</p>
                                <p className="font-mono text-sm font-bold text-neutral-900">{order.tracking_number}</p>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-neutral-600">
                            <p className="font-roboto text-xs uppercase tracking-widest">Ver Detalles</p>
                            <ChevronRight size={18} className="group-hover:translate-x-1 transition" aria-hidden="true" />
                          </div>
                        </div>
                      </Link>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </section>

    </div>
  );
}
