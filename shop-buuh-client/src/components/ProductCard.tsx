'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation'; // Importamos useRouter
import { Heart } from 'lucide-react';
import { useWishlistStore } from '@/store/wishlist.store';
import { useAuthStore } from '@/store/auth.store';
import { useCartStore } from '@/store/cart.store';
import { toast } from '@/store/toast.store';

export default function ProductCard({ product }: { product: any }) {
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlistStore();
  const { isAuth } = useAuthStore();
  const { addItem } = useCartStore();
  const router = useRouter(); // Hook para navegación suave

  const [inWishlist, setInWishlist] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isOutOfStock, setIsOutOfStock] = useState(false);

  useEffect(() => {
    // Sincroniza el corazón rojo si el producto ya está en la lista global
    setInWishlist(isInWishlist(product.id));
    
    // Verificar si el producto está agotado
    setIsOutOfStock(product.stock <= 0);
  }, [product.id, product.stock, isInWishlist]);

  const handleWishlistToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuth) {
      router.push('/login'); // Usamos router.push para no perder el estado
      return;
    }

    setIsLoading(true);
    try {
      if (inWishlist) {
        await removeFromWishlist(product.id);
        setInWishlist(false);
      } else {
        await addToWishlist(product.id);
        setInWishlist(true);
      }
    } catch (error) {
      console.error('Error toggling wishlist:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuth) {
      router.push('/login');
      return;
    }

    if (isOutOfStock) {
      toast.error('Este producto está agotado');
      return;
    }

    addItem(product);
    // Opcional: Podrías poner una alerta pequeña o toast aquí "Agregado al carrito"
  };

  return (
    <div className="group">
      <Link href={`/products/${product.slug}`} className="block">
        <div className="relative aspect-[3/4] overflow-hidden bg-neutral-100 mb-4">
          <img
            src={product.images_urls?.[0] || '/placeholder.jpg'}
            alt={product.name}
            className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700 group-hover:scale-105"
          />

          {/* 🔒 Badge de AGOTADO */}
          {isOutOfStock && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="text-white font-oswald text-lg uppercase tracking-wider">
                Agotado
              </span>
            </div>
          )}

          {/* Botón de wishlist */}
          <button
            onClick={handleWishlistToggle}
            disabled={isLoading}
            className="absolute top-4 right-4 bg-white rounded-full p-2 shadow-md hover:shadow-lg transition-shadow opacity-0 group-hover:opacity-100"
            title={inWishlist ? 'Remover de wishlist' : 'Añadir a wishlist'}
          >
            <Heart
              size={20}
              className={`transition-all ${inWishlist ? 'fill-red-500 text-red-500' : 'text-neutral-400'}`}
              strokeWidth={1.5}
            />
          </button>

          {/* 🔒 Botón de agregar al carrito (solo si hay stock) */}
          {!isOutOfStock && (
            <button
              onClick={handleAddToCart}
              className="absolute bottom-0 left-0 right-0 bg-brand text-white py-2 font-roboto text-xs uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity hover:bg-brand-dark"
              title="Agregar al carrito"
            >
              + Carrito
            </button>
          )}
        </div>
      </Link>
      
      <Link href={`/products/${product.slug}`} className="block">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="font-oswald text-sm uppercase tracking-wider text-black group-hover:underline transition truncate max-w-[150px]">
                {product.name}
            </h3>
            <p className="font-roboto text-[10px] text-neutral-400 uppercase tracking-widest">
                {product.brand}
            </p>
          </div>
          <p className="font-roboto text-sm font-bold text-brand">
            ${Number(product.price).toFixed(2)}
          </p>
        </div>
      </Link>
    </div>
  );
}