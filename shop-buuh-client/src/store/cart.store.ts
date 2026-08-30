"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Product } from "@/types/product";

export interface CartItem extends Product {
  id: string;
  name: string;
  brand: string;
  price: number;
  quantity: number;
  size: string;
  images_urls: string[];
}

interface CartState {
  items: CartItem[];
  // Dueño actual del carrito persistido (id de usuario, o null si es invitado).
  // Se usa para aislar carritos entre cuentas distintas en el mismo navegador
  // sin depender de una clave de localStorage dinámica (zustand/persist solo
  // evalúa `name` una vez, al crear el store, así que no puede variar por sesión).
  ownerId: string | null;

  addItem: (product: Product) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  // Alinea el carrito con el usuario autenticado: si cambió de cuenta
  // (o pasó de invitado a autenticado, o viceversa), vacía el carrito anterior.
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
        if (get().ownerId === userId) return;
        set({ items: [], ownerId: userId });
      },

      addItem: (product) => {
        const items = get().items;
        const existing = items.find((i) => i.id === product.id);

        if (existing) {
          // 🔒 Validación: no agregar más que el stock disponible
          const newQuantity = existing.quantity + 1;
          if (newQuantity > product.stock) {
            console.warn(
              `Stock insuficiente para ${product.name}. Stock disponible: ${product.stock}, Cantidad solicitada: ${newQuantity}`
            );
            return; // No agregar si excede el stock
          }

          set({
            items: items.map((i) =>
              i.id === product.id
                ? { ...i, quantity: newQuantity }
                : i
            ),
          });
        } else {
          // 🔒 Validación: verificar que hay stock al agregar por primera vez
          if (product.stock < 1) {
            console.warn(`Producto ${product.name} sin stock disponible`);
            return;
          }

          set({
            items: [...items, { ...product, quantity: 1 }],
          });
        }
      },

      removeItem: (productId) => {
        set({
          items: get().items.filter((i) => i.id !== productId),
        });
      },

      clearCart: () => {
        set({ items: [] });
      },

      getTotalItems: () => {
        return get().items.reduce((total, item) => total + item.quantity, 0);
      },

      getTotalPrice: () => {
        return get().items.reduce(
          (total, item) => total + item.price * item.quantity,
          0
        );
      },
    }),
    {
      name: "buuh-cart-storage",
      partialize: (state) => ({ items: state.items, ownerId: state.ownerId }),
    }
  )
);
