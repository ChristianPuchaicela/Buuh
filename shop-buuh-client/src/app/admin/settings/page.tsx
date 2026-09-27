'use client';

import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { useEffect } from 'react';
import { BANK_TRANSFER } from '@/lib/payment-config';

export default function AdminSettingsPage() {
  const { token, user } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!token || user?.role !== 'ADMIN') {
      router.push('/');
    }
  }, [token, user, router]);

  return (
    <div className="p-6 md:p-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-oswald text-4xl uppercase mb-3">Configuración</h1>
        <p className="font-roboto text-sm text-neutral-600 uppercase tracking-widest mb-12">
          Ajustes del sistema
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
          {/* INFORMACIÓN DEL SISTEMA */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="border rounded-lg p-6 bg-white"
          >
            <h2 className="font-oswald text-xl uppercase mb-4">Sistema</h2>
            <div className="space-y-3 font-roboto text-sm">
              <div>
                <p className="text-neutral-600">Estado de la API</p>
                <p className="flex items-center gap-2 mt-1">
                  <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                  Conectado
                </p>
              </div>
              <div>
                <p className="text-neutral-600">Versión</p>
                <p className="font-mono text-neutral-900">1.0.0</p>
              </div>
            </div>
          </motion.div>

          {/* SEGURIDAD */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="border rounded-lg p-6 bg-white"
          >
            <h2 className="font-oswald text-xl uppercase mb-4">Seguridad</h2>
            <button className="w-full bg-neutral-900 text-white px-4 py-2 rounded font-oswald text-sm uppercase hover:bg-neutral-800 transition">
              Cambiar Contraseña
            </button>
          </motion.div>

          {/* DATOS BANCARIOS */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="border rounded-lg p-6 bg-white md:col-span-2"
          >
            <h2 className="font-oswald text-xl uppercase mb-4">Información Bancaria</h2>
            <div className="space-y-4">
              <div>
                <label className="block font-roboto text-xs uppercase tracking-widest text-neutral-600 mb-2">
                  Banco
                </label>
                <input
                  type="text"
                  defaultValue={BANK_TRANSFER.bank}
                  className="w-full border rounded px-3 py-2 font-roboto text-sm text-neutral-900"
                  disabled
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-roboto text-xs uppercase tracking-widest text-neutral-600 mb-2">
                    Número de Cuenta
                  </label>
                  <input
                    type="text"
                    defaultValue={BANK_TRANSFER.accountNumber}
                    className="w-full border rounded px-3 py-2 font-roboto text-sm font-mono text-neutral-900"
                    disabled
                  />
                </div>
                <div>
                  <label className="block font-roboto text-xs uppercase tracking-widest text-neutral-600 mb-2">
                    Tipo
                  </label>
                  <input
                    type="text"
                    defaultValue={BANK_TRANSFER.accountType}
                    className="w-full border rounded px-3 py-2 font-roboto text-sm text-neutral-900"
                    disabled
                  />
                </div>
              </div>
              <p className="font-roboto text-xs text-neutral-500">
                Contacta al propietario para cambiar estos datos
              </p>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
