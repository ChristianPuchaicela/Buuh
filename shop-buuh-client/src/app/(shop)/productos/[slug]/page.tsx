"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Product } from "@/types/product";
import { useCartStore } from "@/store/cart.store";
import { motion } from "framer-motion";
import {
  ShoppingBag,
  ChevronLeft,
  AlertCircle,
  Truck,
  MessageCircle,
} from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { toast } from "@/store/toast.store";

export default function ProductDetailPage() {
  const params = useParams();
  const slug = params.slug;

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<number>(0);
  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    if (!slug) return;

    const fetchProduct = async () => {
      try {
        const res = await apiFetch(`/productos/${slug}`);
        if (!res.ok) throw new Error("Producto no encontrado");
        const data = await res.json();
        setProduct(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [slug]);

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center py-40">
        <div className="animate-pulse font-oswald text-xl uppercase tracking-widest text-neutral-500">
          Cargando pieza...
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center p-10 py-40">
        <h1 className="font-oswald text-4xl mb-4 text-black">404</h1>
        <p className="font-roboto text-neutral-500 uppercase tracking-widest mb-8 text-xs">
          Esta pieza ya no está disponible o ha encontrado nuevo dueño.
        </p>
        <Link
          href="/productos"
          className="bg-black text-white px-8 py-3.5 font-bold text-[11px] uppercase tracking-[0.2em] hover:bg-neutral-800 transition-all rounded shadow"
        >
          Volver al catálogo
        </Link>
      </div>
    );
  }

  const images = product.images_urls && product.images_urls.length > 0
    ? product.images_urls
    : ['/placeholder.jpg'];

  const waText = encodeURIComponent(
    `Hola Buuh! 👋 Me interesa la prenda "${product.name}" (${product.brand}, Talla ${product.size}, $${Number(product.price).toFixed(2)}). ¿Sigue disponible?`
  );
  const waUrl = `https://wa.me/593993447232?text=${waText}`;

  return (
    <div className="bg-white min-h-screen">
      {/* BREADCRUMBS & RETORNO */}
      <div className="max-w-6xl mx-auto px-6 pt-28 pb-4">
        <nav aria-label="Ruta de navegación" className="flex items-center gap-2 font-roboto text-[11px] text-neutral-500 uppercase tracking-wider">
          <Link href="/productos" className="inline-flex items-center gap-1.5 hover:text-black transition-colors font-medium">
            <ChevronLeft size={14} aria-hidden="true" />
            Catálogo
          </Link>
          <span className="text-neutral-300">/</span>
          <span className="text-neutral-400">{product.brand}</span>
          <span className="text-neutral-300">/</span>
          <span className="text-black font-semibold truncate max-w-[200px] sm:max-w-sm">
            {product.name}
          </span>
        </nav>
      </div>

      {/* CONTENEDOR PRINCIPAL */}
      <div className="max-w-6xl mx-auto px-6 pb-20 md:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">

          {/* LADO IZQUIERDO: GALERÍA DE IMÁGENES CONTENIDA (5 COLUMNAS) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Marco de Imagen Principal */}
            <div className="relative rounded-2xl overflow-hidden aspect-[4/5] max-h-[480px] sm:max-h-[520px] w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={images[selectedImage] || images[0]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Tira de Miniaturas (si hay más de 1 imagen) */}
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`relative w-16 h-20 rounded-lg overflow-hidden border-2 bg-neutral-100 flex-shrink-0 transition-all ${selectedImage === idx ? 'border-black ring-2 ring-black/20' : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* Badges de Confianza bajo la imagen */}
            <div className="flex items-center gap-2 p-3 bg-neutral-50 rounded-xl border border-neutral-200/70 text-neutral-700">
              <Truck size={16} className="text-brand flex-shrink-0" />
              <span className="font-roboto text-[10px] font-medium uppercase tracking-wider leading-tight">
                Envíos a todo el país vía Servientrega
              </span>
            </div>
          </div>

          {/* LADO DERECHO: DETALLES COMPACTOS Y ACCIÓN (7 COLUMNAS) */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="lg:col-span-7 flex flex-col justify-start space-y-6"
          >
            {/* TÍTULO Y PRECIO */}
            <div className="border-b border-neutral-200/80 pb-6">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-neutral-300">•</span>
                <span className="font-roboto text-[10px] font-bold uppercase tracking-wider text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded">
                  {product.gender}
                </span>
              </div>

              <h1 className="font-oswald text-3xl sm:text-4xl md:text-5xl uppercase tracking-tight text-black leading-tight mb-3">
                {product.name}
              </h1>

              <div className="flex items-baseline gap-3">
                <span className="font-oswald text-3xl md:text-4xl text-brand font-bold">
                  ${Number(product.price).toFixed(2)}
                </span>
                <span className="font-roboto text-[11px] text-neutral-500 uppercase tracking-widest">
                  USD • Impuestos incluidos
                </span>
              </div>
            </div>

            {/* TARJETA DE ESPECIFICACIONES (TALLA Y STOCK) */}
            <div className="grid grid-cols-2 gap-4 bg-neutral-50/80 p-5 rounded-xl border border-neutral-200/80">
              <div>
                <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 font-bold mb-1">
                  Talla de la prenda
                </p>
                <div className="inline-flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-neutral-200 shadow-2xs">
                  <span className="font-oswald text-lg font-bold text-black uppercase">
                    {product.size}
                  </span>
                </div>
              </div>

              <div>
                <p className="font-roboto text-[10px] uppercase tracking-widest text-neutral-500 font-bold mb-1">
                  Disponibilidad
                </p>
                {product.stock > 0 ? (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-roboto text-xs font-bold text-neutral-800">
                      {product.stock === 1 ? '1 unidad (Pieza única)' : `${product.stock} disponibles`}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                    <span className="font-roboto text-xs font-bold text-red-600">Agotado</span>
                  </div>
                )}
              </div>
            </div>

            {/* BOTONES DE COMPRA Y ACCIÓN */}
            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => {
                  const result = addItem(product);
                  if (result === 'added') toast.success(`${product.name} agregado al carrito`);
                  else if (result === 'max_reached') toast.info('No hay más unidades disponibles de esta pieza');
                  else toast.error('Este producto está agotado');
                }}
                className="w-full flex items-center justify-center gap-3 bg-black hover:bg-neutral-800 text-white py-4 px-6 rounded-xl font-oswald text-sm uppercase tracking-[0.25em] transition-all shadow-md hover:shadow-lg disabled:bg-neutral-300 disabled:cursor-not-allowed group cursor-pointer"
              >
                <ShoppingBag size={18} className="group-hover:scale-110 transition-transform" aria-hidden="true" />
                {product.stock > 0 ? 'Añadir al Carrito' : 'Pieza Agotada'}
              </button>

              {product.stock === 1 && (
                <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2.5 rounded-xl font-roboto text-xs">
                  <AlertCircle size={15} className="text-amber-600 flex-shrink-0" />
                  <span>Esta es la <strong>única unidad disponible</strong>. Si alguien la compra, no volverá a estar en stock.</span>
                </div>
              )}
            </div>

            {/* DESCRIPCIÓN SIMPLE Y LIMPIA (SI EXISTE) */}
            {product.description && (
              <div className="pt-4 border-t border-neutral-100">
                <p className="font-roboto text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1.5">
                  Descripción de la prenda
                </p>
                <p className="font-roboto text-xs text-neutral-600 leading-relaxed font-light">
                  {product.description}
                </p>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}