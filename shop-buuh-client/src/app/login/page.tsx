"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/store/auth.store";
import { motion } from "framer-motion";
import { ArrowRight, Lock, Mail } from "lucide-react";
import Navbar from "@/components/Navbar";
import { apiJson, errorMessage } from "@/lib/api";
import { safeReturnUrl } from "@/lib/safe-return-url";

interface LoginResponse {
  access_token: string;
  user: { id: string; email: string; full_name: string; role: string };
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useAuthStore((state) => state.login);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Solo rutas internas: evita open redirects (spec 010).
  const returnUrl = searchParams.get("returnUrl");
  const sessionExpired = searchParams.get("expired") === "1";
  const registerHref = returnUrl
    ? `/register?returnUrl=${encodeURIComponent(safeReturnUrl(returnUrl))}`
    : "/register";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await apiJson<LoginResponse>(`/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      login(data.access_token, {
        id: data.user.id,
        email: data.user.email,
        full_name: data.user.full_name,
        role: data.user.role,
      });

      // Si venía de otra página (sesión expirada, página privada, CTA de un
      // producto), vuelve ahí; si no, redirección según el rol.
      const fallback = data.user.role === "ADMIN" ? "/admin/orders" : "/";
      router.push(safeReturnUrl(returnUrl, fallback));
    } catch (err) {
      setError(errorMessage(err, "Credenciales incorrectas"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md w-full"
    >
      <div className="text-center mb-10">
        <h1 className="text-4xl font-oswald uppercase tracking-tighter text-black mb-2">
          Bienvenido de vuelta
        </h1>
        <p className="font-roboto text-[10px] uppercase tracking-[0.2em] text-neutral-500 font-bold">
          Ingresa a tu cuenta premium
        </p>
      </div>

      {sessionExpired && !error && (
        <div
          role="status"
          className="bg-neutral-50 text-neutral-800 text-[10px] font-bold uppercase tracking-widest p-4 rounded-xl text-center mb-6 border border-neutral-200"
        >
          Tu sesión expiró. Inicia sesión de nuevo para continuar.
        </div>
      )}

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
        {/* Email Input */}
        <div className="relative group">
          <Mail className="absolute left-0 top-3 text-neutral-500 group-focus-within:text-black transition-colors" size={16} aria-hidden="true" />
          <input
            type="email"
            placeholder="EMAIL"
            aria-label="Correo electrónico"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-transparent border-b-2 border-neutral-100 py-3 pl-8 text-xs font-roboto tracking-widest outline-none focus:border-black transition-all placeholder:text-neutral-800 text-black"
          />
        </div>

        {/* Password Input */}
        <div className="relative group">
          <Lock className="absolute left-0 top-3 text-neutral-500 group-focus-within:text-black transition-colors" size={16} aria-hidden="true" />
          <input
            type="password"
            placeholder="CONTRASEÑA"
            aria-label="Contraseña"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-transparent border-b-2 border-neutral-100 py-3 pl-8 text-xs font-roboto tracking-widest outline-none focus:border-black transition-all placeholder:text-neutral-800 text-black"
          />
        </div>

        <div className="pt-4">
          <button
            disabled={loading}
            className="group relative w-full bg-brand text-white py-5 rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] overflow-hidden transition-all hover:bg-brand-dark hover:shadow-2xl active:scale-[0.98] disabled:bg-neutral-200"
          >
            <span className="relative z-10 flex items-center justify-center gap-2">
              {loading ? "Verificando..." : "Entrar"}
              {!loading && <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" aria-hidden="true" />}
            </span>
          </button>
        </div>
      </form>

      <div className="mt-12 text-center space-y-4">
        <p className="font-roboto text-[10px] tracking-widest text-neutral-500">
          ¿Aún no eres parte de Buuh?
        </p>
        <Link
          href={registerHref}
          className="inline-block font-oswald text-sm uppercase tracking-tighter text-black border-b border-black pb-1 hover:text-neutral-500 hover:border-neutral-500 transition-all"
        >
          Crear una cuenta nueva
        </Link>
      </div>
    </motion.div>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-white flex flex-col items-center justify-center px-6">
      <Navbar />

      {/* useSearchParams necesita un límite de Suspense para el prerender */}
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>

      {/* --- DECORACIÓN --- */}
      <div className="fixed bottom-10 text-[9px] font-roboto tracking-[0.5em] text-neutral-500 uppercase pointer-events-none">
        Buuh Sostenibilidad © 2025
      </div>
    </main>
  );
}
