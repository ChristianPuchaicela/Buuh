'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { User, Mail, Lock, ArrowRight } from 'lucide-react';
import { toast } from '@/store/toast.store';
import { apiFetch, errorMessage } from '@/lib/api';
import { loginUrl } from '@/lib/safe-return-url';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }

    setLoading(true);

    // Mapeo de campos para que coincidan con tu entidad NestJS/TypeORM
    const payload = {
      full_name: formData.name, // Coincide con @Column() full_name en tu entidad User
      email: formData.email.toLowerCase().trim(),
      password: formData.password,
    };

    try {
      const response = await apiFetch(`/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        // Manejo de errores de validación (400 Bad Request) de NestJS
        const errorMessage = Array.isArray(data.message) 
          ? data.message.join(', ') 
          : data.message;
        throw new Error(errorMessage || 'Error en el registro');
      }

      toast.success('¡Cuenta creada con éxito! Bienvenido a Buuh.');
      // Conserva el returnUrl con el que llegó desde el login (spec 010).
      const returnUrl = new URLSearchParams(window.location.search).get('returnUrl');
      router.push(returnUrl ? loginUrl(returnUrl) : '/login');
    } catch (err) {
      setError(errorMessage(err, 'Error en el registro'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-grow flex flex-col items-center justify-center px-6 pt-32 pb-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full"
      >
        <div className="text-center mb-10">
          <h1 className="text-4xl font-oswald uppercase tracking-tighter text-black mb-2">
            Únete a Buuh
          </h1>
          <p className="font-roboto text-[10px] uppercase tracking-[0.2em] text-neutral-500 font-bold">
            Crea tu cuenta de lujo sostenible
          </p>
        </div>

        {error && (
          <motion.div 
            role="alert"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-red-50 text-red-600 text-[10px] font-bold uppercase tracking-widest p-4 rounded-xl text-center mb-6 border border-red-100"
          >
            {error}
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Input Nombre Completo */}
          <div className="relative group">
            <User className="absolute left-0 top-3 text-neutral-500 group-focus-within:text-black transition-colors" size={16} />
            <input
              type="text"
              placeholder="NOMBRE COMPLETO"
              aria-label="Nombre completo"
              autoComplete="name"
              required
              className="w-full bg-transparent border-b-2 border-neutral-100 py-3 pl-8 text-xs font-roboto tracking-widest outline-none focus:border-black transition-all placeholder:text-neutral-800 text-black"
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          {/* Input Email */}
          <div className="relative group">
            <Mail className="absolute left-0 top-3 text-neutral-500 group-focus-within:text-black transition-colors" size={16} />
            <input
              type="email"
              placeholder="EMAIL"
              aria-label="Correo electrónico"
              autoComplete="email"
              required
              className="w-full bg-transparent border-b-2 border-neutral-100 py-3 pl-8 text-xs font-roboto tracking-widest outline-none focus:border-black transition-all placeholder:text-neutral-800 text-black"
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          {/* Input Password */}
          <div className="relative group">
            <Lock className="absolute left-0 top-3 text-neutral-500 group-focus-within:text-black transition-colors" size={16} />
            <input
              type="password"
              placeholder="CONTRASEÑA"
              aria-label="Contraseña"
              autoComplete="new-password"
              required
              minLength={8}
              className="w-full bg-transparent border-b-2 border-neutral-100 py-3 pl-8 text-xs font-roboto tracking-widest outline-none focus:border-black transition-all placeholder:text-neutral-800 text-black"
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            />
          </div>
          <p className="font-roboto text-[9px] text-neutral-500 tracking-widest -mt-3">
            Mínimo 8 caracteres, con al menos una letra y un número
          </p>

          {/* Input Confirmar Password */}
          <div className="relative group">
            <Lock className="absolute left-0 top-3 text-neutral-500 group-focus-within:text-black transition-colors" size={16} />
            <input
              type="password"
              placeholder="CONFIRMAR CONTRASEÑA"
              aria-label="Confirmar contraseña"
              autoComplete="new-password"
              required
              minLength={8}
              className="w-full bg-transparent border-b-2 border-neutral-100 py-3 pl-8 text-xs font-roboto tracking-widest outline-none focus:border-black transition-all placeholder:text-neutral-800 text-black"
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <div className="pt-4">
            <button
              disabled={loading}
              className="group relative w-full bg-brand text-white py-5 rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] overflow-hidden transition-all hover:bg-brand-dark hover:shadow-2xl active:scale-[0.98] disabled:bg-neutral-200"
            >
              <span className="relative z-10 flex items-center justify-center gap-2">
                {loading ? "PROCESANDO..." : "REGISTRARME"}
                {!loading && <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />}
              </span>
            </button>
          </div>
        </form>

        <div className="mt-12 text-center space-y-4">
          <p className="font-roboto text-[10px] tracking-widest text-neutral-500">
            ¿Ya tienes una cuenta?
          </p>
          <Link 
            href="/login" 
            className="inline-block font-oswald text-sm uppercase tracking-tighter text-black border-b border-black pb-1 hover:text-neutral-500 hover:border-neutral-500 transition-all"
          >
            Inicia Sesión aquí
          </Link>
        </div>
      </motion.div>
    </div>
  );
}