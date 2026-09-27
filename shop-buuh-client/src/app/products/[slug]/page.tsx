"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import { Product } from "@/types/product";
import { useCartStore } from "@/store/cart.store";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { motion } from "framer-motion";
import { ShoppingBag, ChevronLeft, AlertCircle } from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { loginUrl } from "@/lib/safe-return-url";

export default function ProductDetailPage() {
  const params = useParams();
  const slug = params.slug;

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [addMessage, setAddMessage] = useState<string | null>(null);
  const { isAuth } = useAuthStore();
  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    if (!slug) return;

    const fetchProduct = async () => {
      try {
        const res = await apiFetch(`/products/${slug}`);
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

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="animate-pulse font-oswald text-2xl uppercase tracking-widest">Cargando pieza...</div>
    </div>
  );

  if (!product) return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-white p-10">
      <h1 className="font-oswald text-4xl mb-4">404</h1>
      <p className="font-roboto text-neutral-500 uppercase tracking-widest mb-8">Esta historia ya no está disponible.</p>
      <Link href="/products" className="border border-black px-8 py-3 font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-black hover:text-white transition-all">
        Volver al catálogo
      </Link>
    </main>
  );

  return (
    <main className="min-h-screen bg-white">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-6 py-24 md:py-32 grid grid-cols-1 lg:grid-cols-2 gap-16">
        
        {/* Lado Izquierdo: Imagen Editorial */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="relative aspect-[3/4] bg-neutral-50 overflow-hidden group rounded-sm"
        >
          <Link href="/products" className="absolute top-6 left-6 z-10 flex items-center gap-2 font-roboto text-[10px] font-black uppercase tracking-widest text-neutral-500 hover:text-black transition-colors">
            <ChevronLeft size={14} /> Volver
          </Link>
          
          <img 
            src={product.images_urls?.[0] || 'https://via.placeholder.com/800x1000'} 
            alt={product.name} 
            className="w-full h-full object-cover grayscale hover:grayscale-0 transition-all duration-1000"
          />
        </motion.div>

        {/* Lado Derecho: Info Curada */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col justify-center"
        >
          <div className="mb-10">
            <p className="font-roboto text-[11px] font-black text-neutral-500 uppercase tracking-[0.3em] mb-4">
              {product.brand} — Second Life
            </p>
            <h1 className="font-oswald text-5xl md:text-6xl uppercase leading-none mb-6 text-black tracking-tighter">
              {product.name}
            </h1>
            <p className="font-oswald text-3xl text-brand">
              ${Number(product.price).toFixed(2)}
            </p>
          </div>

          {/* Detalles Técnicos */}
          <div className="grid grid-cols-2 gap-8 border-y border-neutral-100 py-8 mb-8">
            <div>
              <p className="font-roboto text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-2">Talla disponible</p>
              <span className="font-oswald text-lg uppercase text-black">{product.size}</span>
            </div>
            <div>
              <p className="font-roboto text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-2">Stock Disponible</p>
              {product.stock > 0 ? (
                <div>
                  <span className="font-oswald text-lg uppercase text-black">
                    {product.stock} {product.stock === 1 ? 'pieza' : 'piezas'}
                  </span>
                  {product.stock === 1 && (
                    <p className="font-roboto text-[9px] text-orange-600 mt-1">Última disponible</p>
                  )}
                </div>
              ) : (
                <span className="font-oswald text-lg uppercase text-red-600">Agotado</span>
              )}
            </div>
          </div>

          {/* Descripción Real del Backend */}
          <div className="mb-12">
            <p className="font-roboto text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-4">Historia de la pieza</p>
            <p className="font-roboto text-sm text-neutral-600 leading-relaxed max-w-md">
              {product.description || "Esta pieza única ha sido seleccionada por su calidad y diseño atemporal. Al elegirla, estás extendiendo el ciclo de vida del lujo sostenible."}
            </p>
          </div>

          {/* Botón de Acción */}
          <div className="space-y-4">
            {!isAuth && product.stock > 0 ? (
              // Invitado: enlace real al login que vuelve a esta pieza (spec 010).
              <Link
                href={loginUrl(`/products/${product.slug}`)}
                className="group relative w-full overflow-hidden bg-brand text-white py-6 font-black text-xs uppercase tracking-[0.4em] transition-all hover:bg-brand-dark hover:shadow-2xl flex items-center justify-center gap-3"
              >
                <ShoppingBag size={18} aria-hidden="true" />
                Inicia Sesión para Comprar
              </Link>
            ) : (
              <button
                disabled={product.stock <= 0}
                onClick={() => {
                  if (product.stock > 0) {
                    addItem(product);
                    setAddMessage('✅ Añadido al carrito');
                    setTimeout(() => setAddMessage(null), 2000);
                  }
                }}
                className="group relative w-full overflow-hidden bg-brand text-white py-6 font-black text-xs uppercase tracking-[0.4em] transition-all hover:bg-brand-dark hover:shadow-2xl disabled:bg-neutral-300 disabled:cursor-not-allowed"
              >
                <span className="relative z-10 flex items-center justify-center gap-3">
                  <ShoppingBag size={18} aria-hidden="true" />
                  {product.stock > 0 ? 'Añadir al Carrito' : 'Pieza Vendida'}
                </span>
              </button>
            )}

            {/* Mensaje de confirmación */}
            {addMessage && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-green-50 border border-green-200 text-green-700 px-4 py-2 rounded text-center font-roboto text-xs"
              >
                {addMessage}
              </motion.div>
            )}

            {/* Alerta si es la última pieza */}
            {product.stock === 1 && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-orange-50 border border-orange-200 text-orange-700 px-4 py-3 rounded flex items-start gap-3 font-roboto text-xs"
              >
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                <span>Es la última pieza disponible. ¡Decide rápido!</span>
              </motion.div>
            )}
          </div>

          <p className="mt-6 font-roboto text-[9px] text-neutral-500 uppercase tracking-widest text-center">
            Envío a todo Ecuador por Servientrega
          </p>
        </motion.div>
      </div>

      <Footer />
    </main>
  );
}