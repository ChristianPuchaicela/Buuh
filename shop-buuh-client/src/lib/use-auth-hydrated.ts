"use client";

import { useSyncExternalStore } from "react";
import { useAuthStore } from "@/store/auth.store";

/**
 * true cuando la sesión persistida ya se leyó de localStorage.
 *
 * En el servidor (y en el render de hidratación del cliente) devuelve false,
 * así el HTML del servidor y el primer render del cliente coinciden y no hay
 * hydration mismatch; justo después pasa a true.
 */
export function useAuthHydrated(): boolean {
  return useSyncExternalStore(
    useAuthStore.subscribe,
    () => useAuthStore.getState().hasHydrated,
    () => false,
  );
}
