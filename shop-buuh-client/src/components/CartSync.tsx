"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/auth.store";
import { useCartStore } from "@/store/cart.store";

/**
 * Mantiene el carrito aislado por cuenta. Cuando cambia el usuario
 * autenticado (login, logout o cambio de cuenta en el mismo navegador),
 * vacía el carrito si pertenecía a otra sesión. No renderiza nada.
 */
export default function CartSync() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const syncOwner = useCartStore((state) => state.syncOwner);

  useEffect(() => {
    if (!hasHydrated) return; // esperar a que zustand/persist termine de leer el storage
    syncOwner(userId);
  }, [userId, hasHydrated, syncOwner]);

  return null;
}
