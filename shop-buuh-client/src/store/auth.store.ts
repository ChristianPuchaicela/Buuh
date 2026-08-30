"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UserData {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

interface AuthState {
  token: string | null;
  user: UserData | null;
  isAuth: boolean;
  hasHydrated: boolean;

  login: (token: string, user: UserData) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuth: false,
      hasHydrated: false,

      login: (token, user) => {
        set({
          token,
          user,
          isAuth: true,
        });
      },

      logout: () => {

        set({
          token: null,
          user: null,
          isAuth: false,
        });
      },
    }),
    {
      name: "buuh-auth-storage",
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.hasHydrated = true;
        }
      },
    }
  )
);
