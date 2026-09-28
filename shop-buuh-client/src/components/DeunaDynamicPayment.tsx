'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle, ExternalLink, RotateCw, TimerOff } from 'lucide-react';
import { apiJson, errorMessage } from '@/lib/api';
import { toast } from '@/store/toast.store';

interface DeunaCharge {
  payment_id: string;
  // REFUND_PENDING: el cobro entró pero la prenda ya se vendió (spec 014).
  status: 'PENDING' | 'APPROVED' | 'EXPIRED' | 'FAILED' | 'REFUND_PENDING' | 'REFUNDED';
  amount: string;
  currency: 'USD';
  qr_image: string | null;
  deeplink: string | null;
  expires_at: string | null;
  provider: string;
  reused: boolean;
}

interface PaymentStatusResponse {
  payment_id: string;
  status: DeunaCharge['status'];
  order_status: string;
  expires_at: string | null;
}

type Phase = 'creating' | 'pending' | 'expired' | 'approved' | 'refund';

const phaseFor = (status: DeunaCharge['status']): Phase | null =>
  status === 'APPROVED'
    ? 'approved'
    : status === 'REFUND_PENDING' || status === 'REFUNDED'
      ? 'refund'
      : status === 'EXPIRED' || status === 'FAILED'
        ? 'expired'
        : null;

const POLL_MS = 4000;

interface DeunaDynamicPaymentProps {
  orderId: string;
  shortId: string;
  /** El proveedor confirmó el pago (orden PAID, o cancelada con reembolso si la prenda ya se vendió). */
  onPaid: () => void;
  /** No se pudo usar el cobro dinámico: volver al QR estático (Fase 0). */
  onFallback: (reason: string) => void;
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Cobro Deuna con QR dinámico y confirmación automática (spec 009, Fase 1).
 * Crea (o reutiliza) el cobro en el backend, muestra QR + contador y consulta
 * el estado cada 4 s. La pantalla de "pago confirmado" SOLO aparece cuando el
 * backend dice APPROVED: nunca se confía en el navegador.
 */
export default function DeunaDynamicPayment({ orderId, shortId, onPaid, onFallback }: DeunaDynamicPaymentProps) {
  const [phase, setPhase] = useState<Phase>('creating');
  const [charge, setCharge] = useState<DeunaCharge | null>(null);
  const [createKey, setCreateKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [simulating, setSimulating] = useState(false);

  // Crear (o reutilizar) el cobro. Se repite con "Generar nuevo código".
  useEffect(() => {
    let cancelled = false;
    apiJson<DeunaCharge>(`/pagos/deuna/${orderId}`, { method: 'POST' })
      .then((data) => {
        if (cancelled) return;
        setCharge(data);
        setPhase(phaseFor(data.status) ?? 'pending');
      })
      .catch((error) => {
        if (!cancelled) onFallback(errorMessage(error, 'Deuna no está disponible en este momento'));
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, createKey, onFallback]);

  // Consulta de estado mientras el cobro está pendiente.
  const paymentId = charge?.payment_id;
  useEffect(() => {
    if (phase !== 'pending' || !paymentId) return;
    const check = async () => {
      try {
        const res = await apiJson<PaymentStatusResponse>(`/pagos/${paymentId}/estado`);
        const next = phaseFor(res.status);
        if (next) setPhase(next);
      } catch {
        // Error de red puntual: se reintenta en el próximo ciclo.
      }
    };
    const timer = setInterval(check, POLL_MS);
    return () => clearInterval(timer);
  }, [phase, paymentId]);

  // Contador de vencimiento (1 s).
  useEffect(() => {
    if (phase !== 'pending') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // Pago confirmado: avisar a la página (que redirige al detalle de la orden).
  useEffect(() => {
    if (phase !== 'approved' && phase !== 'refund') return;
    const timer = setTimeout(onPaid, phase === 'refund' ? 6000 : 2500);
    return () => clearTimeout(timer);
  }, [phase, onPaid]);

  const remainingMs = charge?.expires_at ? new Date(charge.expires_at).getTime() - now : null;
  const timedOut = phase === 'pending' && remainingMs !== null && remainingMs <= 0;

  const regenerate = () => {
    setPhase('creating');
    setCharge(null);
    setCreateKey((k) => k + 1);
  };

  const simulatePayment = async () => {
    if (!paymentId) return;
    setSimulating(true);
    try {
      await apiJson(`/pagos/dev/simular-webhook/${paymentId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const res = await apiJson<PaymentStatusResponse>(`/pagos/${paymentId}/estado`);
      const next = phaseFor(res.status);
      if (next) setPhase(next);
    } catch (error) {
      toast.error(errorMessage(error, 'No se pudo simular el pago'));
    } finally {
      setSimulating(false);
    }
  };

  return (
    <section aria-labelledby="deuna-dinamico-titulo" className="border-2 border-neutral-900 rounded-lg p-6 md:p-8">
      <h2 id="deuna-dinamico-titulo" className="font-oswald text-2xl uppercase mb-6 text-black">
        Pagar con Deuna
      </h2>

      {/* Región viva: anuncia los cambios de estado a lectores de pantalla. */}
      <div aria-live="polite" className="sr-only">
        {phase === 'approved' && '¡Pago confirmado!'}
        {phase === 'refund' && 'Recibimos tu pago, pero la prenda ya se vendió. Te devolveremos el dinero.'}
        {(phase === 'expired' || timedOut) && 'El código expiró.'}
      </div>

      {phase === 'creating' && (
        <p role="status" className="font-roboto text-sm text-neutral-500 uppercase tracking-widest py-16 text-center animate-pulse">
          Generando tu código de pago...
        </p>
      )}

      {phase === 'approved' && (
        <div className="py-12 text-center">
          <CheckCircle size={56} className="mx-auto mb-4 text-green-700" aria-hidden="true" />
          <p className="font-oswald text-3xl uppercase text-black mb-2">¡Pago confirmado!</p>
          <p className="font-roboto text-sm text-neutral-600">
            Deuna confirmó tu pago de ${charge?.amount}. Te llevamos a tu orden #{shortId}...
          </p>
        </div>
      )}

      {phase === 'refund' && (
        <div className="py-12 text-center">
          <AlertCircle size={56} className="mx-auto mb-4 text-amber-600" aria-hidden="true" />
          <p className="font-oswald text-3xl uppercase text-black mb-2">La prenda ya se vendió</p>
          <p className="font-roboto text-sm text-neutral-600">
            Deuna confirmó tu pago de ${charge?.amount}, pero otra persona pagó antes. Te devolveremos el dinero.
            Te llevamos a tu orden #{shortId}...
          </p>
        </div>
      )}

      {(phase === 'expired' || timedOut) && (
        <div className="py-10 text-center">
          <TimerOff size={48} className="mx-auto mb-4 text-neutral-500" aria-hidden="true" />
          <p className="font-oswald text-2xl uppercase text-black mb-2">El código expiró</p>
          <p className="font-roboto text-sm text-neutral-600 mb-6">
            Si ya pagaste, espera unos segundos: la confirmación puede tardar. Si no, genera un código nuevo.
          </p>
          <button
            type="button"
            onClick={regenerate}
            className="inline-flex items-center gap-2 bg-black text-white px-6 py-3 font-roboto text-xs font-bold uppercase tracking-[0.2em] hover:bg-neutral-800 transition"
          >
            <RotateCw size={14} aria-hidden="true" /> Generar nuevo código
          </button>
        </div>
      )}

      {phase === 'pending' && !timedOut && charge && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <figure className="flex flex-col items-center">
            {charge.qr_image && (
              // eslint-disable-next-line @next/next/no-img-element -- imagen data:/https: del proveedor
              <img
                src={charge.qr_image}
                alt={`Código QR de Deuna para pagar $${charge.amount} de la orden #${shortId}`}
                width={240}
                height={240}
                className="w-60 h-60 border border-neutral-200 rounded"
              />
            )}
            <figcaption className="mt-2 font-roboto text-xs text-neutral-600">
              Vence en <span className="font-bold tabular-nums">{remainingMs !== null ? formatRemaining(remainingMs) : '--:--'}</span>
            </figcaption>
          </figure>

          <div className="space-y-5">
            <div>
              <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-600 mb-1">Monto</p>
              <p className="font-oswald text-4xl text-black">${charge.amount}</p>
              <p className="font-roboto text-xs text-neutral-600 mt-1">El monto ya va dentro del código: no tienes que escribirlo.</p>
            </div>

            {charge.deeplink && (
              <a
                href={charge.deeplink}
                className="flex items-center justify-center gap-2 w-full bg-brand text-white py-4 font-roboto text-xs font-bold uppercase tracking-[0.2em] hover:bg-brand-dark transition"
              >
                Abrir Deuna <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}

            <ol className="space-y-2 font-roboto text-sm text-neutral-800 list-decimal pl-5">
              <li>{charge.deeplink ? 'Escanea el QR con la app Deuna o, en el celular, toca "Abrir Deuna".' : 'Escanea el QR con la app Deuna.'}</li>
              <li>Confirma el pago en la app.</li>
              <li>Listo: esta página se actualiza sola cuando Deuna confirme. No necesitas enviar comprobante.</li>
            </ol>

            <p role="status" className="font-roboto text-xs text-neutral-500 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
              Esperando la confirmación de Deuna...
            </p>

            {charge.provider === 'fake' && (
              <div className="border border-dashed border-amber-400 bg-amber-50 rounded p-3">
                <p className="font-roboto text-[11px] text-amber-900 mb-2">
                  Proveedor simulado (solo desarrollo). En producción este botón no existe.
                </p>
                <button
                  type="button"
                  onClick={simulatePayment}
                  disabled={simulating}
                  className="w-full border border-amber-600 text-amber-900 py-2 font-roboto text-[11px] font-bold uppercase tracking-widest hover:bg-amber-100 disabled:opacity-50 transition"
                >
                  {simulating ? 'Simulando...' : 'Simular pago aprobado'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
