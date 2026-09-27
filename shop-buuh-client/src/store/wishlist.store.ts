import { create } from 'zustand';
import { useAuthStore } from './auth.store';
import { apiFetch } from '@/lib/api';

interface WishlistItem {
  id: string;
  added_at: string;
  // El backend devuelve el producto completo (relations: ['product']); stock y
  // brand son opcionales en el tipo por si algún día se recorta la respuesta:
  // sin stock la tarjeta no ofrece "+ Carrito" (spec 011).
  product: {
    id: string;
    name: string;
    slug: string;
    price: number | string;
    images_urls: string[];
    brand?: string;
    stock?: number;
    size?: string;
  };
}

interface WishlistStore {
  wishlist: WishlistItem[];
  isLoading: boolean;
  fetchWishlist: () => Promise<void>;
  addToWishlist: (productId: string) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  clearWishlist: () => void;
}

export const useWishlistStore = create<WishlistStore>((set, get) => ({
  wishlist: [],
  isLoading: false,

  fetchWishlist: async () => {
    const { token } = useAuthStore.getState();
    if (!token) return;

    set({ isLoading: true });
    try {
      const res = await apiFetch(`/wishlist`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        set({ wishlist: data });
      }
    } catch (error) {
      console.error('Error cargando wishlist:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  addToWishlist: async (productId: string) => {
    const { token } = useAuthStore.getState();
    if (!token) return;

    try {
      const res = await apiFetch(`/wishlist/${productId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        // Recargar wishlist para estar sincronizado
        await get().fetchWishlist();
      }
    } catch (error) {
      console.error('Error agregando a wishlist:', error);
    }
  },

  removeFromWishlist: async (productId: string) => {
    const { token } = useAuthStore.getState();
    if (!token) return;

    try {
      const res = await apiFetch(`/wishlist/${productId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        // Recargar wishlist para estar sincronizado
        await get().fetchWishlist();
      }
    } catch (error) {
      console.error('Error removiendo de wishlist:', error);
    }
  },

  isInWishlist: (productId: string) => {
    const { wishlist } = get();
    return wishlist.some((item) => item.product.id === productId);
  },

  clearWishlist: () => {
    set({ wishlist: [] });
  },
}));
