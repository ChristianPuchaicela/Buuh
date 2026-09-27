"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import { useAuthHydrated } from "@/lib/use-auth-hydrated";
import { loginUrl } from "@/lib/safe-return-url";

interface RequireAuthProps {
  children: React.ReactNode;
  role?: "ADMIN";
}

/**
 * Guarda de páginas privadas (spec 010). Espera a que la sesión persistida se
 * lea antes de decidir —para no expulsar a alguien que sí tiene sesión— y
 * redirige a /login?returnUrl=<ruta actual> si no hay sesión.
 */
export default function RequireAuth({ children, role }: RequireAuthProps) {
  const hydrated = useAuthHydrated();
  const isAuth = useAuthStore((s) => s.isAuth);
  const userRole = useAuthStore((s) => s.user?.role);
  const router = useRouter();

  const allowed = isAuth && (!role || userRole === role);

  useEffect(() => {
    if (!hydrated || allowed) return;
    if (!isAuth) {
      // Se lee de window (y no con useSearchParams) para no obligar a cada
      // página protegida a envolverse en <Suspense> durante el prerender.
      router.replace(loginUrl(window.location.pathname + window.location.search));
    } else {
      router.replace("/");
    }
  }, [hydrated, allowed, isAuth, router]);

  if (!hydrated || !allowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white" role="status">
        <p className="font-roboto text-xs animate-pulse text-neutral-500 uppercase tracking-widest">
          Verificando sesión...
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
