"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCartStore } from "@/store/cart.store";

interface UserData {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

/**
 * - "user": el usuario pulsó "Cerrar sesión". Se vacía el carrito (privacidad
 *   en computadoras compartidas).
 * - "expired": el JWT expiró (el backend respondió 401). El carrito se conserva
 *   y se reasocia si vuelve a entrar la misma cuenta (spec 010).
 */
export type LogoutReason = "user" | "expired";

interface AuthState {
  token: string | null;
  user: UserData | null;
  isAuth: boolean;
  // true cuando zustand/persist terminó de leer localStorage. No se persiste.
  hasHydrated: boolean;

  login: (token: string, user: UserData) => void;
  logout: (reason?: LogoutReason) => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuth: false,
      hasHydrated: false,

      login: (token, user) => {
        set({ token, user, isAuth: true });
      },

      logout: (reason = "user") => {
        set({ token: null, user: null, isAuth: false });
        if (reason === "user") {
          useCartStore.getState().reset();
        }
      },

      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: "buuh-auth-storage",
      partialize: (state) => ({ token: state.token, user: state.user, isAuth: state.isAuth }),
      // Se usa la acción del propio estado (y no useAuthStore.setState): con
      // localStorage la hidratación corre de forma síncrona dentro de create(),
      // antes de que la constante useAuthStore exista.
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
