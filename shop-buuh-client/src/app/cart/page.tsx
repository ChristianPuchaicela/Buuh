"use client";

import { useCartStore } from "@/store/cart.store";
import { AlertCircle } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ShippingForm from "@/components/ShippingForm";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { motion } from "framer-motion";
import { toast } from "@/store/toast.store";
import { apiFetch } from "@/lib/api";

export default function CartPage() {
  const router = useRouter();
  const { items, removeItem, clearCart } = useCartStore();
  const [stockWarnings, setStockWarnings] = useState<string[]>([]);
  const { isAuth, token } = useAuthStore();

  const [mounted, setMounted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [shippingData, setShippingData] = useState<any>(null);
  const [shippingCost, setShippingCost] = useState(0);
  // Stock real, revalidado contra el backend al entrar al carrito. El `stock`
  // guardado en cada CartItem es solo la foto de cuando se agregó el producto
  // (puede estar desactualizada si cambió en otra pestaña o días después).
  const [freshStock, setFreshStock] = useState<Record<string, number>>({});

  useEffect(() => setMounted(true), []);

  // Revalida el stock real de cada producto del carrito contra el backend.
  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;

    const revalidateStock = async () => {
      const entries = await Promise.all(
        items.map(async (item) => {
          try {
            const res = await apiFetch(`/products/${item.slug}`);
            if (!res.ok) return [item.id, 0] as const; // ya no existe / fue dado de baja
            const data = await res.json();
            return [item.id, Number(data.stock)] as const;
          } catch {
            // Sin red: no podemos confirmar el stock real, no penalizamos al usuario
            return [item.id, item.stock] as const;
          }
        })
      );
      if (!cancelled) setFreshStock(Object.fromEntries(entries));
    };

    revalidateStock();
    return () => {
      cancelled = true;
    };
  }, [items]);

  const stockFor = (itemId: string, fallback: number) => freshStock[itemId] ?? fallback;

  useEffect(() => {
    // Verifica si algún producto en el carrito supera el stock real disponible
    const warnings: string[] = [];
    items.forEach((item) => {
      const availableStock = stockFor(item.id, item.stock);
      if (availableStock === 0) {
        warnings.push(
          `El producto "${item.name}" está agotado y debe ser removido del carrito.`
        );
      } else if (item.quantity > availableStock) {
        warnings.push(
          `Stock insuficiente para "${item.name}". En carrito: ${item.quantity}, disponible: ${availableStock}`
        );
      }
    });
    setStockWarnings(warnings);
  }, [items, freshStock]);

  if (!mounted) return null;

  if (!isAuth || !token) {
    return (
      <main className="min-h-screen bg-white flex flex-col justify-between">
        <Navbar />
        <div className="flex flex-col items-center justify-center flex-grow">
          <h2 className="font-oswald text-3xl uppercase mb-4">Debes Iniciar Sesión</h2>
          <button
            onClick={() => router.push("/login")}
            className="bg-black text-white px-8 py-3 font-oswald uppercase text-sm tracking-wider hover:bg-neutral-900"
          >
            Ir a Login
          </button>
        </div>
        <Footer />
      </main>
    );
  }

  const subtotal = items.reduce((total, item) => {
    return total + Number(item.price) * item.quantity;
  }, 0);

  const total = subtotal + shippingCost;

  const handleShippingChange = (address: any, cost: number) => {
    setShippingData(address);
    setShippingCost(cost);
  };

  const handleCheckout = async () => {
    if (!shippingData) {
      toast.error("Por favor completa la información de envío");
      return;
    }

    setIsProcessing(true);

    try {
      const orderPayload = {
        items: items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        })),
        shipping_address: shippingData,
      };

      const res = await apiFetch(`/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify(orderPayload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Error al crear la orden");
      }

      toast.success(`¡Orden creada! ID: ${data.id} · Total: $${data.total}`);
      clearCart();
      router.push(`/orders/${data.id}/pay`);

    } catch (error: any) {
      console.error(error);
      toast.error("Error: " + error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (items.length === 0) {
    return (
      <main className="min-h-screen bg-white flex flex-col justify-between">
        <Navbar />
        <div className="flex flex-col items-center justify-center flex-grow">
          <h2 className="font-oswald text-3xl uppercase mb-4">Tu Carrito está Vacío</h2>
          <button
            onClick={() => router.push("/")}
            className="bg-black text-white px-8 py-3 font-oswald uppercase text-sm tracking-wider hover:bg-neutral-900"
          >
            Volver a la Tienda
          </button>
        </div>
        <Footer />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white flex flex-col justify-between">
      <Navbar />

      <section className="pt-24 pb-20 px-6 md:px-12 max-w-7xl mx-auto w-full flex-grow">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-oswald text-5xl uppercase mb-12 text-black"
        >
          Carrito de Compras
        </motion.h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* PRODUCTOS + ENVÍO */}
          <div className="lg:col-span-2 space-y-12">
            {/* PRODUCTOS */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <h2 className="font-oswald text-2xl uppercase mb-6">Productos ({items.length})</h2>
              {items.map((item) => {
                const availableStock = stockFor(item.id, item.stock);
                return (
                <div
                  key={item.id}
                  className="border border-neutral-200 p-6 flex gap-6 items-center hover:border-black transition relative"
                >
                  <div className="w-28 h-28 bg-neutral-100 rounded-sm overflow-hidden flex-shrink-0">
                    {item.images_urls?.length > 0 ? (
                      <img
                        src={item.images_urls[0]}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-neutral-400">
                        Sin Foto
                      </div>
                    )}
                  </div>

                  <div className="flex-grow">
                    <h3 className="font-oswald text-lg uppercase text-black">{item.name}</h3>
                    <p className="font-roboto text-xs text-neutral-500 uppercase tracking-widest mt-1">
                      {item.brand} | Talla: {item.size}
                    </p>
                    <p className="font-roboto text-sm text-neutral-400 mt-2">
                      ${Number(item.price).toFixed(2)} x {item.quantity}
                    </p>
                    {/* Advertencia de stock (revalidado contra el backend) */}
                    {availableStock === 0 ? (
                      <div className="mt-2 flex items-center gap-2 text-xs text-red-600">
                        <AlertCircle size={14} />
                        Producto agotado
                      </div>
                    ) : item.quantity > availableStock && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-orange-600">
                        <AlertCircle size={14} />
                        Stock insuficiente. Disponible: {availableStock}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-4">
                    <p className="font-oswald text-lg font-bold">
                      ${(Number(item.price) * item.quantity).toFixed(2)}
                    </p>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="font-roboto text-[10px] text-red-500 uppercase tracking-widest hover:underline"
                    >
                      Remover
                    </button>
                  </div>
                </div>
                );
              })}
            </motion.div>

            {/* FORMULARIO DE ENVÍO */}
            <ShippingForm onShippingChange={handleShippingChange} loading={isProcessing} />
          </div>

          {/* RESUMEN */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="border border-neutral-200 rounded-lg p-8 bg-neutral-50/50 h-fit sticky top-32"
          >
            <h2 className="font-oswald text-2xl uppercase mb-8 pb-6 border-b border-neutral-200 text-black">
              Resumen
            </h2>

            <div className="space-y-4 mb-8">
              <div className="flex justify-between font-roboto text-sm">
                <span className="text-neutral-600">Subtotal</span>
                <span className="font-bold text-neutral-600">${subtotal.toFixed(2)}</span>
              </div>

              <div className="flex justify-between font-roboto text-sm">
                <span className="text-neutral-600">Envío</span>
                <span className={shippingCost > 0 ? "font-bold text-green-600" : "text-neutral-400"}>
                  {shippingCost > 0 ? `$${shippingCost.toFixed(2)}` : "Por confirmar"}
                </span>
              </div>

              <div className="border-t border-neutral-200 pt-4 mt-4 flex justify-between font-oswald text-xl">
                <span>Total</span>
                <span className="text-black">${total.toFixed(2)}</span>
              </div>
            </div>


            {/* Si hay advertencias de stock, deshabilitar compra y mostrar mensaje */}
            {stockWarnings.length > 0 && (
              <div className="mb-4 p-4 bg-orange-50 border border-orange-200 text-orange-700 rounded text-xs flex flex-col gap-2">
                {stockWarnings.map((msg, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <AlertCircle size={14} />
                    {msg}
                  </div>
                ))}
                <div className="mt-2">Por favor ajusta tu carrito antes de continuar.</div>
              </div>
            )}

            <button
              onClick={handleCheckout}
              disabled={isProcessing || !shippingData || stockWarnings.length > 0}
              className={`w-full py-4 font-oswald text-sm uppercase tracking-wider transition ${
                isProcessing || !shippingData || stockWarnings.length > 0
                  ? "bg-neutral-300 text-neutral-600 cursor-not-allowed"
                  : "bg-black text-white hover:bg-neutral-900"
              }`}
            >
              {isProcessing ? "Procesando..." : stockWarnings.length > 0 ? "Corrige el stock" : "Confirmar Compra"}
            </button>

            {!shippingData && (
              <p className="font-roboto text-[10px] text-neutral-400 uppercase tracking-widest text-center mt-4">
                Completa envío para continuar
              </p>
            )}
          </motion.div>
        </div>
      </section>

      <Footer />
    </main>
  );
}