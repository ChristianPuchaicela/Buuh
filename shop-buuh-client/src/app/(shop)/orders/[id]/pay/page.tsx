'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import RequireAuth from '@/components/RequireAuth';
import { toast } from '@/store/toast.store';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

const BANK_INFO = {
  bank: 'Pichincha',
  account: '2211983076',
  accountType: 'Ahorros',
  holder: 'Christian Geovanny Puchaicela Curipoma',
  id: '1725447294',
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
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [transactionCode, setTransactionCode] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // Libera la URL temporal de la vista previa al cambiarla o salir.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!file) return;

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      if (transactionCode) {
        formData.append('transaction_code', transactionCode);
      }

      const res = await apiFetch(
        `/payments/upload-evidence/${id}`,
        {
          method: 'POST',
          body: formData,
        }
      );

      if (res.ok) {
        setSubmitted(true);
        setTimeout(() => {
          router.push(`/orders/${id}`);
        }, 3000);
      } else {
        toast.error('Error al enviar el comprobante');
      }
    } catch (error) {
      console.error(error);
      toast.error('Error al procesar la solicitud');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-grow flex flex-col">

      <section className="pt-16 pb-20 px-6 md:px-12 max-w-4xl mx-auto w-full flex-grow">
        {/* BREADCRUMB */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center gap-2 mb-8 font-roboto text-xs text-neutral-500 uppercase tracking-widest"
        >
          <Link href={`/orders/${id}`} className="hover:text-black transition flex items-center gap-2">
            <ArrowLeft size={16} />
            Volver a la Orden
          </Link>
        </motion.div>

        {submitted ? (
          /* PANTALLA DE ÉXITO */
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-2xl mx-auto text-center py-20"
          >
            <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle size={48} className="text-green-600" />
            </div>
            <h1 className="font-oswald text-4xl uppercase mb-4">¡Comprobante Recibido!</h1>
            <p className="font-roboto text-neutral-600 mb-4 text-lg">
              Hemos recibido tu comprobante de pago. Nuestro equipo lo verificará en las próximas horas.
            </p>
            <p className="font-roboto text-neutral-500 mb-8">
              Serás notificado por email cuando confirmemos tu pago.
            </p>
            <Link
              href={`/orders/${id}`}
              className="inline-block bg-black text-white px-8 py-3 font-oswald text-sm uppercase hover:bg-neutral-800 transition"
            >
              Ir a mis órdenes
            </Link>
          </motion.div>
        ) : (
          /* FORMULARIO DE PAGO */
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="font-oswald text-4xl uppercase mb-12 text-black">
              Subir Comprobante de Pago
            </h1>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              {/* FORMULARIO */}
              <div className="lg:col-span-2">
                <form onSubmit={handleSubmit} className="space-y-8">
                  {/* CÓDIGO DE TRANSACCIÓN */}
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
                    <label htmlFor="transaction-code" className="block font-oswald text-lg uppercase mb-4">
                      Referencia o Código de Transacción
                      <span className="text-neutral-700 text-xs"> (opcional)</span>
                    </label>
                    <input
                      id="transaction-code"
                      type="text"
                      value={transactionCode}
                      onChange={(e) => setTransactionCode(e.target.value)}
                      placeholder="Ej: TRF2024001234"
                      className="w-full border border-neutral-300 px-5 py-4 rounded font-roboto text-sm focus:outline-none focus:border-black focus:ring-1 focus:ring-black"
                    />
                    <p className="font-roboto text-[10px] text-neutral-500 mt-2 uppercase tracking-widest">
                      Si tu banco proporciona un código o referencia, inclúyelo aquí
                    </p>
                  </motion.div>

                  {/* CARGA DE ARCHIVO */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                  >
                    <p id="comprobante-titulo" className="block font-oswald text-lg uppercase mb-4 text-black">
                      Comprobante de Pago *
                    </p>
                    {/* El input es sr-only (no `hidden`): sigue siendo enfocable con Tab y
                        el label muestra el foco con focus-within (spec 012). */}
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-neutral-300 rounded-lg p-8 cursor-pointer hover:border-black hover:bg-neutral-50 transition focus-within:border-black focus-within:ring-2 focus-within:ring-black focus-within:ring-offset-2">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleFileChange}
                        className="sr-only"
                        aria-labelledby="comprobante-titulo"
                        aria-describedby="comprobante-ayuda"
                        required
                      />
                      <svg
                        aria-hidden="true"
                        className="w-12 h-12 text-neutral-500 mb-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                      <p className="font-oswald text-sm uppercase text-neutral-700">
                        {file ? 'Cambiar comprobante' : 'Haz clic para elegir tu comprobante'}
                      </p>
                      <p id="comprobante-ayuda" className="font-roboto text-xs text-neutral-500 mt-1">
                        {file ? `Seleccionado: ${file.name}` : 'Imagen PNG, JPG o WEBP (máx. 5MB)'}
                      </p>
                    </label>
                  </motion.div>

                  {/* PREVIEW */}
                  {preview && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="border border-green-200 rounded-lg p-4 bg-green-50"
                    >
                      <p className="font-oswald text-sm uppercase mb-3 text-green-800">Vista Previa</p>
                      <img
                        src={preview}
                        alt="Comprobante"
                        className="w-full h-80 object-contain rounded"
                      />
                    </motion.div>
                  )}

                  {/* BOTÓN ENVÍO */}
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    type="submit"
                    disabled={!file || loading}
                    className="w-full bg-black text-white py-4 font-oswald text-sm uppercase tracking-wider hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {loading ? 'Enviando Comprobante...' : 'Enviar Comprobante'}
                  </motion.button>
                </form>
              </div>

              {/* BARRA LATERAL CON DATOS BANCARIOS */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="space-y-6 h-fit"
              >
                {/* INSTRUCCIONES */}
                <div className="border border-blue-200 rounded-lg p-6 bg-blue-50">
                  <h3 className="font-oswald text-lg uppercase mb-4 text-blue-800">¿Qué es un comprobante?</h3>
                  <p className="font-roboto text-xs leading-relaxed text-blue-900">
                    Captura de pantalla o foto del comprobante que genera tu banco después de hacer la transferencia. Incluye fecha, hora y concepto.
                  </p>
                </div>

                {/* DATOS BANCARIOS */}
                <div className="border-2 border-yellow-300 rounded-lg p-6 bg-yellow-50">
                  <h3 className="font-oswald text-lg uppercase mb-4 text-yellow-800">Datos Bancarios</h3>
                  <div className="space-y-4 font-roboto text-xs">
                    <div>
                      <p className="uppercase tracking-widest text-yellow-700 mb-1">Banco</p>
                      <p className="font-bold text-yellow-900">{BANK_INFO.bank}</p>
                    </div>
                    <div>
                      <p className="uppercase tracking-widest text-yellow-700 mb-1">Tipo de Cuenta</p>
                      <p className="font-bold text-yellow-900">{BANK_INFO.accountType}</p>
                    </div>
                    <div>
                      <p className="uppercase tracking-widest text-yellow-700 mb-1">Número de Cuenta</p>
                      <p className="font-bold text-yellow-900 font-mono text-sm">{BANK_INFO.account}</p>
                    </div>
                    <div className="border-t border-yellow-200 pt-4">
                      <p className="uppercase tracking-widest text-yellow-700 mb-1">Titular</p>
                      <p className="font-bold text-yellow-900">{BANK_INFO.holder}</p>
                    </div>
                    <div>
                      <p className="uppercase tracking-widest text-yellow-700 mb-1">Cédula</p>
                      <p className="font-bold text-yellow-900 font-mono text-sm">{BANK_INFO.id}</p>
                    </div>
                  </div>
                </div>

                {/* PASOS */}
                <div className="border border-neutral-200 rounded-lg p-6">
                  <h3 className="font-oswald text-lg uppercase mb-4 text-black">Pasos</h3>
                  <ol className="space-y-3 font-roboto text-xs">
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-black text-white rounded-full flex items-center justify-center font-bold text-[10px]">
                        1
                      </span>
                      <span className="pt-0.5 text-black">Realiza la transferencia a la cuenta anterior</span>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-black text-white rounded-full flex items-center justify-center font-bold text-[10px]">
                        2
                      </span>
                      <span className="pt-0.5 text-black">Tu banco mostrará un comprobante</span>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-black text-white rounded-full flex items-center justify-center font-bold text-[10px]">
                        3
                      </span>
                      <span className="pt-0.5 text-black">Captura una foto o pantalla</span>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-black text-white rounded-full flex items-center justify-center font-bold text-[10px]">
                        4
                      </span>
                      <span className="pt-0.5 text-black">Sube el archivo arriba</span>
                    </li>
                  </ol>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </section>

    </div>
  );
}