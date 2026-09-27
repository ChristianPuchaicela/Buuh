"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Product } from "@/types/product";

export interface CartItem extends Omit<Product, "price"> {
  // Foto del precio al agregar; el carrito lo revalida contra el backend al
  // entrar (el backend siempre cobra el precio vigente).
  price: number;
  quantity: number;
}

export type AddItemResult = "added" | "out_of_stock" | "max_reached";

interface CartState {
  items: CartItem[];
  // Dueño actual del carrito persistido (id de usuario, o null si es invitado).
  // Se usa para aislar carritos entre cuentas distintas en el mismo navegador
  // sin depender de una clave de localStorage dinámica (zustand/persist solo
  // evalúa `name` una vez, al crear el store, así que no puede variar por sesión).
  ownerId: string | null;

  addItem: (product: Product) => AddItemResult;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  // Vacía el carrito y lo desasocia de cualquier cuenta (cierre de sesión voluntario).
  reset: () => void;
  // Actualiza el precio de los productos cuyo precio cambió en el backend.
  updatePrices: (prices: Record<string, number>) => void;
  // Alinea el carrito con el usuario autenticado. Si entra una cuenta distinta
  // a la dueña, vacía el carrito. Con userId null (sesión expirada) no hace nada:
  // el carrito se conserva para cuando vuelva a entrar la misma cuenta.
  syncOwner: (userId: string | null) => void;

  getTotalItems: () => number;
  getTotalPrice: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      ownerId: null,

      syncOwner: (userId) => {
        const { ownerId } = get();
        if (userId === null || ownerId === userId) return;
        if (ownerId === null) {
          set({ ownerId: userId });
          return;
        }
        set({ items: [], ownerId: userId });
      },

      addItem: (product) => {
        const items = get().items;
        const existing = items.find((i) => i.id === product.id);
        const stock = Number(product.stock);

        // Sin información de stock no se puede validar: no se agrega.
        if (!Number.isFinite(stock) || stock < 1) return "out_of_stock";

        if (existing) {
          const newQuantity = existing.quantity + 1;
          if (newQuantity > stock) return "max_reached";

          set({
            items: items.map((i) => (i.id === product.id ? { ...i, quantity: newQuantity } : i)),
          });
          return "added";
        }

        set({
          items: [...items, { ...product, price: Number(product.price), quantity: 1 }],
        });
        return "added";
      },

      removeItem: (productId) => {
        set({ items: get().items.filter((i) => i.id !== productId) });
      },

      clearCart: () => {
        set({ items: [] });
      },

      reset: () => {
        set({ items: [], ownerId: null });
      },

      updatePrices: (prices) => {
        set({
          items: get().items.map((i) =>
            prices[i.id] !== undefined && prices[i.id] !== i.price ? { ...i, price: prices[i.id] } : i
          ),
        });
      },

      getTotalItems: () => {
        return get().items.reduce((total, item) => total + item.quantity, 0);
      },

      getTotalPrice: () => {
        return get().items.reduce((total, item) => total + Number(item.price) * item.quantity, 0);
      },
    }),
    {
      name: "buuh-cart-storage",
      partialize: (state) => ({ items: state.items, ownerId: state.ownerId }),
    }
  )
);
