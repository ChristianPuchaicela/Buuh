'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { useWishlistStore } from '@/store/wishlist.store';
import { useAuthStore } from '@/store/auth.store';
import { useCartStore } from '@/store/cart.store';
import { toast } from '@/store/toast.store';
import { loginUrl } from '@/lib/safe-return-url';
import type { Product } from '@/types/product';

import { imageSrc } from '@/lib/image-src';
// La wishlist y otros listados pueden traer el producto sin todos los campos:
// sin `stock` no se ofrece "+ Carrito" (no se puede validar), se enlaza a la ficha.
type CardProduct = Pick<Product, 'id' | 'name' | 'slug' | 'price' | 'images_urls'> &
  Partial<Pick<Product, 'brand' | 'stock' | 'size'>>;

// En dispositivos con mouse (pointer-fine) las acciones aparecen con hover o
// cuando el foco está dentro de la tarjeta; en táctil se ven siempre (spec 011).
const REVEAL =
  'pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100 transition-opacity';
const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black';

export default function ProductCard({ product }: { product: CardProduct }) {
  const inWishlist = useWishlistStore((s) => s.wishlist.some((item) => item.product.id === product.id));
  const addToWishlist = useWishlistStore((s) => s.addToWishlist);
  const removeFromWishlist = useWishlistStore((s) => s.removeFromWishlist);
  const isAuth = useAuthStore((s) => s.isAuth);
  const addItem = useCartStore((s) => s.addItem);
  const router = useRouter();
  const pathname = usePathname();
  const [wishlistBusy, setWishlistBusy] = useState(false);

  const href = `/productos/${product.slug}`;
  const hasStockInfo = typeof product.stock === 'number';
  const isOutOfStock = hasStockInfo && (product.stock as number) <= 0;
  const canAddToCart = hasStockInfo && !isOutOfStock;

  const handleWishlistToggle = async () => {
    if (!isAuth) {
      router.push(loginUrl(pathname));
      return;
    }
    setWishlistBusy(true);
    try {
      if (inWishlist) {
        await removeFromWishlist(product.id);
      } else {
        await addToWishlist(product.id);
      }
    } finally {
      setWishlistBusy(false);
    }
  };

  const handleAddToCart = () => {
    const result = addItem(product as Product);
    if (result === 'added') toast.success(`${product.name} agregado al carrito`);
    else if (result === 'max_reached') toast.info('No hay más unidades disponibles de esta pieza');
    else toast.error('Este producto está agotado');
  };

  return (
    <article className="group">
      <div className="relative aspect-[3/4] overflow-hidden bg-neutral-100 mb-4">
        {/* Enlace duplicado de la imagen: fuera del orden de Tab y del árbol de
            accesibilidad (el enlace principal es el nombre, abajo). */}
        <Link href={href} tabIndex={-1} aria-hidden="true" className="block w-full h-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- migración a next/image fuera de esta spec */}
          <img
            src={imageSrc(product.images_urls?.[0])}
            alt=""
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          {isOutOfStock && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="text-white font-oswald text-lg uppercase tracking-wider">Agotado</span>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={handleWishlistToggle}
          disabled={wishlistBusy}
          aria-pressed={inWishlist}
          aria-label={inWishlist ? `Quitar ${product.name} de favoritos` : `Agregar ${product.name} a favoritos`}
          className={`absolute top-3 right-3 bg-white rounded-full p-2.5 shadow-md hover:shadow-lg ${REVEAL} ${inWishlist ? 'pointer-fine:opacity-100' : ''} ${FOCUS_RING}`}
        >
          <Heart
            size={20}
            aria-hidden="true"
            strokeWidth={1.5}
            className={`transition-all ${inWishlist ? 'fill-red-500 text-red-500' : 'text-neutral-600'}`}
          />
        </button>

        {canAddToCart && (
          <button
            type="button"
            onClick={handleAddToCart}
            aria-label={`Agregar ${product.name} al carrito`}
            className={`absolute bottom-0 left-0 right-0 bg-brand text-white py-3 font-roboto text-xs font-bold uppercase tracking-wider hover:bg-brand-dark ${REVEAL} ${FOCUS_RING}`}
          >
            + Carrito
          </button>
        )}
      </div>

      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0">
          <h3 className="font-oswald text-sm uppercase tracking-wider text-black line-clamp-2">
            <Link href={href} className={`hover:underline ${FOCUS_RING}`}>
              {product.name}
            </Link>
          </h3>
          {product.brand && (
            <p className="font-roboto text-[10px] text-neutral-500 uppercase tracking-widest">{product.brand}</p>
          )}
        </div>
        <p className="font-roboto text-sm font-bold text-brand shrink-0">${Number(product.price).toFixed(2)}</p>
      </div>
    </article>
  );
}
