'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, CheckCircle, Copy, ExternalLink, Landmark, MessageCircle, Smartphone } from 'lucide-react';
import RequireAuth from '@/components/RequireAuth';
import DeunaDynamicPayment from '@/components/DeunaDynamicPayment';
import ErrorState from '@/components/ErrorState';
import { toast } from '@/store/toast.store';
import { apiFetch, apiJson, ApiError, errorMessage } from '@/lib/api';
import { BANK_TRANSFER, DEUNA_STATIC, isDeunaLinkActive, whatsappUrl } from '@/lib/payment-config';
import { unavailableItems, type Order, type OrderStatus } from '@/types/order';

type Method = 'deuna' | 'transfer';

// Estados en los que el backend acepta un comprobante (spec 014: solo sin pagar).
const PAYABLE: OrderStatus[] = ['PENDING_PAYMENT'];

// Cada cuánto se revisa si las prendas siguen disponibles mientras el cliente
// está en esta página: se apartan recién al confirmar el pago (spec 014).
const AVAILABILITY_POLL_MS = 30_000;

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Pendiente de pago',
  WAITING_PROOF: 'Esperando comprobante',
  VERIFYING_PAYMENT: 'Verificando pago',
  PAID: 'Pagada',
  SHIPPED: 'Enviada',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
};

export default function PaymentPage() {
  return (
    <RequireAuth>
      <Payment />
    </RequireAuth>
  );
}

function Payment() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  // Cobro Deuna dinámico con confirmación automática disponible (spec 009, Fase 1).
  const [deunaDynamic, setDeunaDynamic] = useState(false);
  // El cliente (o un error) pidió volver al QR estático + comprobante (Fase 0).
  const [staticFallback, setStaticFallback] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'not_found' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [method, setMethod] = useState<Method>('deuna');
  const [submitted, setSubmitted] = useState(false);

  // Se carga la orden para mostrar el monto exacto a pagar (spec 009, Fase 0).
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiJson<Order>(`/pedidos/${id}`),
      // Si falla, se asume sin cobro dinámico: queda el flujo manual (Fase 0).
      apiJson<{ deuna_dynamic: boolean }>('/pagos/metodos').catch(() => ({ deuna_dynamic: false })),
    ])
      .then(([data, methods]) => {
        if (cancelled) return;
        setOrder(data);
        setDeunaDynamic(methods.deuna_dynamic);
        setStatus('ready');
      })
      .catch((error) => {
        if (cancelled) return;
        const notFound = error instanceof ApiError && (error.status === 404 || error.status === 403);
        setStatus(notFound ? 'not_found' : 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  // Revisa la disponibilidad en segundo plano (sin pantalla de carga).
  const pending = status === 'ready' && order?.status === 'PENDING_PAYMENT' && !submitted;
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => {
      apiJson<Order>(`/pedidos/${id}`)
        .then(setOrder)
        .catch(() => {
          // Error de red puntual: se reintenta en el próximo ciclo.
        });
    }, AVAILABILITY_POLL_MS);
    return () => clearInterval(timer);
  }, [pending, id]);

  const shortId = id.slice(0, 8).toUpperCase();
  const soldOut = order ? unavailableItems(order) : [];

  const handleDeunaPaid = useCallback(() => router.push(`/pedidos/${id}`), [router, id]);
  const handleDeunaFallback = useCallback((reason: string) => {
    toast.info(`${reason}. Puedes pagar con el QR de Buuh y enviarnos el comprobante.`);
    setStaticFallback(true);
  }, []);

  // El cobro dinámico solo aplica a órdenes PENDING_PAYMENT (el backend
  // responde 409 en otro estado, p. ej. WAITING_PROOF tras un rechazo).
  const useDynamicDeuna =
    method === 'deuna' && deunaDynamic && !staticFallback && order?.status === 'PENDING_PAYMENT' && soldOut.length === 0;

  return (
    <div className="flex-grow flex flex-col">
      <section className="pt-32 pb-20 px-6 md:px-12 max-w-3xl mx-auto w-full flex-grow">
        <Link
          href={`/pedidos/${id}`}
          className="inline-flex items-center gap-2 mb-8 font-roboto text-xs text-neutral-500 uppercase tracking-widest hover:text-black transition"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Volver a la Orden
        </Link>

        {status === 'loading' && (
          <p role="status" className="font-roboto text-sm text-neutral-500 uppercase tracking-widest py-20 text-center animate-pulse">
            Cargando orden...
          </p>
        )}

        {status === 'error' && (
          <ErrorState
            message="No pudimos cargar esta orden."
            onRetry={() => {
              setStatus('loading');
              setReloadKey((k) => k + 1);
            }}
          />
        )}

        {status === 'not_found' && (
          <div className="py-20 text-center">
            <h1 className="font-oswald text-3xl uppercase mb-4 text-black">Orden no encontrada</h1>
            <Link href="/perfil/pedidos" className="inline-block bg-black text-white px-6 py-3 font-oswald text-sm uppercase">
              Ver mis órdenes
            </Link>
          </div>
        )}

        {status === 'ready' && order && submitted && <SuccessMessage orderId={id} />}

        {status === 'ready' && order && !submitted && !PAYABLE.includes(order.status) && (
          <div className="py-16 text-center" role="status">
            <h1 className="font-oswald text-3xl uppercase mb-4 text-black">Esta orden ya no está pendiente de pago</h1>
            <p className="font-roboto text-sm text-neutral-600 mb-8">
              Estado actual: <strong>{STATUS_LABEL[order.status] ?? order.status}</strong>
            </p>
            <Link href={`/pedidos/${id}`} className="inline-block bg-black text-white px-6 py-3 font-oswald text-sm uppercase">
              Ver la orden
            </Link>
          </div>
        )}

        {status === 'ready' && order && !submitted && PAYABLE.includes(order.status) && soldOut.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-10">
            <div role="alert" className="border-2 border-amber-300 bg-amber-50 rounded-lg p-6 md:p-8 font-roboto text-sm text-amber-900 space-y-3">
              <p className="font-oswald text-2xl uppercase text-black flex items-center gap-3">
                <AlertCircle size={24} aria-hidden="true" className="text-amber-600 flex-shrink-0" />
                {soldOut.length === 1 ? 'Esta prenda ya se vendió' : 'Estas prendas ya se vendieron'}
              </p>
              <p>{soldOut.map((item) => item.product?.name).join(', ')}</p>
              <p>
                <strong>No hagas el pago.</strong> Otra persona pagó antes; las prendas se apartan cuando se confirma el pago.
                Este pedido se cancela solo en 24 horas.
              </p>
            </div>
            {/* Si ya pagó, registrar el comprobante deja el reembolso en marcha:
                al aprobarlo, el pedido pasa a "sin stock" con reembolso pendiente. */}
            <ProofForm
              orderId={id}
              shortId={shortId}
              amount={Number(order.total_amount)}
              method={method}
              soldOut
              onSuccess={() => setSubmitted(true)}
            />
          </motion.div>
        )}

        {status === 'ready' && order && !submitted && PAYABLE.includes(order.status) && soldOut.length === 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-10">
            <header>
              <p className="font-roboto text-[10px] uppercase tracking-[0.2em] text-neutral-500 mb-2">Orden #{shortId}</p>
              <h1 className="font-oswald text-4xl uppercase text-black">Pagar orden</h1>
              <p className="font-oswald text-2xl text-brand mt-2">Total: ${Number(order.total_amount).toFixed(2)}</p>
              <p className="font-roboto text-sm text-neutral-600 mt-3">
                La prenda se aparta cuando confirmamos tu pago. Si otra persona paga antes, te devolvemos el dinero.
              </p>
            </header>

            <MethodSelector method={method} onChange={setMethod} />

            {method === 'deuna' ? (
              useDynamicDeuna ? (
                <DeunaDynamicPayment
                  orderId={id}
                  shortId={shortId}
                  onPaid={handleDeunaPaid}
                  onFallback={handleDeunaFallback}
                />
              ) : (
                <DeunaPanel amount={Number(order.total_amount)} shortId={shortId} />
              )
            ) : (
              <TransferPanel amount={Number(order.total_amount)} />
            )}

            {useDynamicDeuna ? (
              // Con confirmación automática no hace falta comprobante; se deja
              // el flujo manual como respaldo (spec 009, ajuste 3).
              <p className="font-roboto text-sm text-neutral-600 text-center">
                ¿Problemas con el código?{' '}
                <button
                  type="button"
                  onClick={() => setStaticFallback(true)}
                  className="underline font-bold text-black hover:text-brand"
                >
                  Paga con el QR de Buuh y envíanos el comprobante
                </button>
              </p>
            ) : (
              <ProofForm
                orderId={id}
                shortId={shortId}
                amount={Number(order.total_amount)}
                method={method}
                onSuccess={() => setSubmitted(true)}
              />
            )}
          </motion.div>
        )}
      </section>
    </div>
  );
}

function MethodSelector({ method, onChange }: { method: Method; onChange: (m: Method) => void }) {
  const options: { value: Method; title: string; desc: string; Icon: typeof Smartphone }[] = [
    { value: 'deuna', title: 'Deuna', desc: 'Escanea el QR o abre la app', Icon: Smartphone },
    { value: 'transfer', title: 'Transferencia bancaria', desc: 'Banco Pichincha, cuenta de ahorros', Icon: Landmark },
  ];

  return (
    <fieldset>
      <legend className="font-oswald text-lg uppercase mb-4 text-black">Método de pago</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {options.map(({ value, title, desc, Icon }) => (
          // Radios reales (sr-only): funcionan con Tab + flechas (spec 012).
          <label
            key={value}
            className={`flex items-start gap-3 border-2 rounded-lg p-4 cursor-pointer transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-black has-[:focus-visible]:ring-offset-2 ${
              method === value ? 'border-black bg-neutral-50' : 'border-neutral-200 hover:border-neutral-400'
            }`}
          >
            <input
              type="radio"
              name="payment-method"
              value={value}
              checked={method === value}
              onChange={() => onChange(value)}
              className="sr-only"
            />
            <Icon size={22} aria-hidden="true" className="mt-0.5 flex-shrink-0 text-black" />
            <span>
              <span className="block font-oswald text-base uppercase text-black">{title}</span>
              <span className="block font-roboto text-xs text-neutral-600">{desc}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function DeunaPanel({ amount, shortId }: { amount: number; shortId: string }) {
  const amountText = amount.toFixed(2);
  const linkActive = isDeunaLinkActive();

  const copyAmount = async () => {
    try {
      await navigator.clipboard.writeText(amountText);
      toast.success(`Monto copiado: $${amountText}`);
    } catch {
      toast.info(`Copia el monto manualmente: $${amountText}`);
    }
  };

  return (
    <section aria-labelledby="deuna-titulo" className="border-2 border-neutral-900 rounded-lg p-6 md:p-8">
      <h2 id="deuna-titulo" className="font-oswald text-2xl uppercase mb-6 text-black">Pagar con Deuna</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        <figure className="flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen local fija; migración a next/image fuera de esta spec */}
          <img
            src={DEUNA_STATIC.qrImageSrc}
            alt={`Código QR de Deuna para pagar a ${DEUNA_STATIC.holderName}`}
            width={240}
            height={240}
            className="w-60 h-60 border border-neutral-200 rounded"
          />
          <figcaption className="mt-2 font-roboto text-xs font-bold uppercase tracking-widest text-neutral-700">
            {DEUNA_STATIC.holderName}
          </figcaption>
        </figure>

        <div className="space-y-5">
          <div>
            <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-600 mb-1">Monto exacto a ingresar</p>
            <div className="flex items-center gap-3">
              <p className="font-oswald text-4xl text-black">${amountText}</p>
              <button
                type="button"
                onClick={copyAmount}
                className="inline-flex items-center gap-1.5 border border-black px-3 py-2 font-roboto text-[10px] font-bold uppercase tracking-widest hover:bg-black hover:text-white transition"
              >
                <Copy size={12} aria-hidden="true" /> Copiar monto
              </button>
            </div>
          </div>

          {linkActive && (
            <a
              href={DEUNA_STATIC.payLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full bg-brand text-white py-4 font-roboto text-xs font-bold uppercase tracking-[0.2em] hover:bg-brand-dark transition"
            >
              Abrir Deuna <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only">(se abre en otra pestaña)</span>
            </a>
          )}

          <ol className="space-y-2 font-roboto text-sm text-neutral-800 list-decimal pl-5">
            <li>
              {linkActive
                ? 'Escanea el QR con la app Deuna o, si estás en el celular, toca "Abrir Deuna".'
                : 'Escanea el QR con la app Deuna.'}
            </li>
            <li>
              Ingresa <strong>exactamente ${amountText}</strong>.
            </li>
            <li>
              Si la app te deja escribir una descripción, pon <strong>Orden #{shortId}</strong>.
            </li>
            <li>Paga y guarda la captura del comprobante en tu teléfono.</li>
            <li>Envíanos la foto por WhatsApp y anota tu número de comprobante abajo.</li>
          </ol>
        </div>
      </div>
    </section>
  );
}

function TransferPanel({ amount }: { amount: number }) {
  const rows: [string, string, boolean?][] = [
    ['Banco', BANK_TRANSFER.bank],
    ['Tipo de cuenta', BANK_TRANSFER.accountType],
    ['Número de cuenta', BANK_TRANSFER.accountNumber, true],
    ['Titular', BANK_TRANSFER.holder],
    ['Cédula', BANK_TRANSFER.holderId, true],
    ['Monto', `$${amount.toFixed(2)}`, true],
  ];

  return (
    <section aria-labelledby="transfer-titulo" className="border-2 border-yellow-300 rounded-lg p-6 md:p-8 bg-yellow-50">
      <h2 id="transfer-titulo" className="font-oswald text-2xl uppercase mb-6 text-yellow-900">Datos para transferencia</h2>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-roboto text-sm">
        {rows.map(([label, value, mono]) => (
          <div key={label}>
            <dt className="text-[10px] uppercase tracking-widest text-yellow-800 mb-1">{label}</dt>
            <dd className={`font-bold text-yellow-950 ${mono ? 'font-mono' : ''}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 font-roboto text-xs text-yellow-900">
        Realiza la transferencia en la app o web de tu banco, guarda la captura del comprobante y continúa con los pasos de abajo.
      </p>
    </section>
  );
}

function ProofForm({
  orderId,
  shortId,
  amount,
  method,
  soldOut = false,
  onSuccess,
}: {
  orderId: string;
  shortId: string;
  amount: number;
  method: Method;
  /** La prenda se vendió: el formulario solo sirve para pedir el reembolso. */
  soldOut?: boolean;
  onSuccess: () => void;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [transactionCode, setTransactionCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transactionCode.trim()) {
      toast.error('Por favor ingresa el número de comprobante o referencia bancaria');
      return;
    }
    setLoading(true);

    try {
      // Solo el número de comprobante: la captura va por WhatsApp (spec 009).
      const res = await apiFetch(`/pagos/subir-comprobante/${orderId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transaction_code: transactionCode.trim() }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || 'Error al registrar el pago');
      }

      toast.success('¡Pago registrado con éxito!');
      onSuccess();
      setTimeout(() => router.push(`/pedidos/${orderId}`), 2500);
    } catch (error) {
      toast.error(errorMessage(error, 'Error al registrar el comprobante'));
    } finally {
      setLoading(false);
    }
  };

  const methodName = method === 'deuna' ? 'Deuna' : 'Transferencia Banco Pichincha';
  const reference = transactionCode.trim() ? ` Código/Ref de comprobante: ${transactionCode.trim()}.` : '';
  const waUrl = whatsappUrl(
    soldOut
      ? `Hola Buuh! Pagué mi orden #${shortId} por $${amount.toFixed(2)} pero la prenda aparece vendida.${reference} Adjunto mi comprobante para el reembolso.`
      : `Hola Buuh! 👋 Acabo de realizar el pago de mi orden #${shortId} por $${amount.toFixed(2)} mediante ${methodName}.${reference} Adjunto la imagen de mi comprobante.`
  );

  return (
    <section aria-labelledby="comprobante-seccion" className="border-t border-neutral-200 pt-10">
      <h2 id="comprobante-seccion" className="font-oswald text-2xl uppercase mb-2 text-black">
        {soldOut ? '¿Ya pagaste?' : 'Confirmar y Registrar Pago'}
      </h2>
      <p className="font-roboto text-sm text-neutral-600 mb-8">
        {soldOut
          ? 'Envíanos el comprobante por WhatsApp y registra su número: cuando confirmemos que llegó, te devolvemos el dinero.'
          : 'Envíanos la foto del comprobante a WhatsApp y registra tu número de comprobante aquí para procesar tu orden.'}
      </p>

      {/* PASO 1: ENVIAR POR WHATSAPP */}
      <div className="bg-emerald-50 border-2 border-emerald-300 rounded-xl p-6 mb-8 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-lg flex-shrink-0">
            1
          </div>
          <div className="flex-1">
            <h3 className="font-oswald text-xl uppercase text-emerald-950 mb-1">
              Envía la captura de tu comprobante por WhatsApp
            </h3>
            <p className="font-roboto text-xs text-emerald-800 mb-4 leading-relaxed">
              Toca el botón para abrir nuestro WhatsApp oficial <strong>(+593 99 344 7232)</strong> con el detalle de tu orden <strong>#{shortId}</strong>. Adjunta la foto o captura del comprobante en el chat.
            </p>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-3 w-full sm:w-auto bg-[#25D366] hover:bg-[#20ba5a] text-white px-6 py-3.5 rounded-lg font-roboto text-xs font-bold uppercase tracking-wider transition shadow hover:shadow-md"
            >
              <MessageCircle size={18} />
              Enviar Comprobante a WhatsApp
              <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </div>

      {/* PASO 2: INGRESAR NÚMERO DE COMPROBANTE */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="border border-neutral-300 rounded-xl p-6 bg-white shadow-sm">
          <div className="flex items-start gap-4 mb-4">
            <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center font-bold text-lg flex-shrink-0">
              2
            </div>
            <div>
              <label htmlFor="transaction-code" className="block font-oswald text-xl uppercase text-black">
                Número o Referencia del Comprobante *
              </label>
              <p className="font-roboto text-xs text-neutral-600 mt-1">
                Ingresa el número de documento, autorización o transacción que aparece en tu comprobante.
              </p>
            </div>
          </div>

          <input
            id="transaction-code"
            type="text"
            required
            value={transactionCode}
            onChange={(e) => setTransactionCode(e.target.value)}
            placeholder={method === 'deuna' ? 'Ej: 123456789 o código de aprobación' : 'Ej: TRF2026... o número de transacción'}
            className="w-full border-2 border-neutral-300 px-5 py-4 rounded-lg font-roboto text-base focus:outline-none focus:border-black transition"
          />
        </div>

        {/* BOTÓN REGISTRAR */}
        <button
          type="submit"
          disabled={!transactionCode.trim() || loading}
          className="w-full bg-black text-white py-4 px-6 rounded-lg font-oswald text-base uppercase tracking-wider hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-lg"
        >
          {loading ? 'Registrando pago...' : 'Registrar Pago'}
        </button>

        <p className="text-center font-roboto text-xs text-neutral-500">
          Al registrar tu comprobante, tu orden pasará a estado de verificación. La prenda se aparta cuando confirmemos el pago.
        </p>
      </form>
    </section>
  );
}

function SuccessMessage({ orderId }: { orderId: string }) {
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-2xl mx-auto text-center py-20"
    >
      <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <CheckCircle size={48} className="text-green-700" aria-hidden="true" />
      </div>
      <h1 className="font-oswald text-4xl uppercase mb-4 text-black">¡Pago Registrado!</h1>
      <p className="font-roboto text-neutral-600 mb-6 text-base leading-relaxed">
        Hemos registrado tu número de comprobante. En cuanto nuestro equipo verifique tu pago en WhatsApp o en la cuenta bancaria, prepararemos el envío de tus prendas.
      </p>
      <Link
        href={`/pedidos/${orderId}`}
        className="inline-block bg-black text-white px-8 py-4 font-oswald text-sm uppercase hover:bg-neutral-800 transition rounded shadow"
      >
        Ver Estado de Mi Orden
      </Link>
    </motion.div>
  );
}
