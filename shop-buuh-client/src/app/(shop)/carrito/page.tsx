"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Info } from "lucide-react";
import { motion } from "framer-motion";
import { useCartStore } from "@/store/cart.store";
import { useAuthStore } from "@/store/auth.store";
import { toast } from "@/store/toast.store";
import ShippingForm from "@/components/ShippingForm";
import { ApiError, apiFetch, apiJson, errorMessage } from "@/lib/api";
import { whatsappUrl } from "@/lib/payment-config";
import { loginUrl } from "@/lib/safe-return-url";
import type { ShippingAddress } from "@/types/order";
import type { Product } from "@/types/product";

import { imageSrc } from '@/lib/image-src';
const SHIPPING_FORM_ID = "shipping-form";

interface FreshInfo {
  stock: number;
  price: number | null;
}

interface PriceChange {
  name: string;
  from: number;
  to: number;
}

export default function CartPage() {
  return <CartContent />;
}

function CartContent() {
  const router = useRouter();
  const isAuth = useAuthStore((s) => s.isAuth);
  const items = useCartStore((s) => s.items);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);
  const updatePrices = useCartStore((s) => s.updatePrices);

  const [isProcessing, setIsProcessing] = useState(false);
  const [shippingCost, setShippingCost] = useState<number | null>(null);
  // Stock y precio reales, revalidados contra el backend al entrar al carrito.
  // Lo guardado en cada CartItem es la foto de cuando se agregó el producto.
  const [fresh, setFresh] = useState<Record<string, FreshInfo>>({});
  const [priceChanges, setPriceChanges] = useState<PriceChange[]>([]);
  // Pedido abierto (sin pagar o en verificación) que impide crear otro (spec 014).
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);

  // Solo se revalida cuando cambia QUÉ productos hay (no la cantidad ni el
  // precio), así actualizar precios no dispara otra ronda de requests.
  const productsKey = JSON.stringify(items.map((i) => [i.id, i.slug]));

  useEffect(() => {
    const entries = JSON.parse(productsKey) as [string, string][];
    if (entries.length === 0) return;
    let cancelled = false;

    Promise.all(
      entries.map(async ([id, slug]): Promise<[string, FreshInfo | null]> => {
        try {
          const res = await apiFetch(`/productos/${slug}`);
          if (!res.ok) return [id, { stock: 0, price: null }]; // ya no existe / dado de baja
          const data: Product = await res.json();
          return [id, { stock: Number(data.stock), price: Number(data.price) }];
        } catch {
          // Sin red: no podemos confirmar, no penalizamos al usuario.
          return [id, null];
        }
      })
    ).then((results) => {
      if (cancelled) return;

      const nextFresh: Record<string, FreshInfo> = {};
      const newPrices: Record<string, number> = {};
      const changes: PriceChange[] = [];
      const current = useCartStore.getState().items;

      for (const [id, info] of results) {
        if (!info) continue;
        nextFresh[id] = info;
        const item = current.find((i) => i.id === id);
        if (item && info.price !== null && info.price !== Number(item.price)) {
          newPrices[id] = info.price;
          changes.push({ name: item.name, from: Number(item.price), to: info.price });
        }
      }

      setFresh(nextFresh);
      if (changes.length > 0) {
        setPriceChanges((prev) => [...prev, ...changes]);
        updatePrices(newPrices);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [productsKey, updatePrices]);

  const stockFor = (itemId: string, fallback: number) => fresh[itemId]?.stock ?? fallback;

  const stockWarnings = useMemo(() => {
    const warnings: string[] = [];
    for (const item of items) {
      const available = fresh[item.id]?.stock ?? item.stock;
      if (available === 0) {
        warnings.push(`El producto "${item.name}" está agotado y debe ser removido del carrito.`);
      } else if (item.quantity > available) {
        warnings.push(`Stock insuficiente para "${item.name}". En carrito: ${item.quantity}, disponible: ${available}`);
      }
    }
    return warnings;
  }, [items, fresh]);

  const subtotal = items.reduce((total, item) => total + Number(item.price) * item.quantity, 0);
  const total = subtotal + (shippingCost ?? 0);

  // Recibe los datos del formulario leídos en el momento de confirmar: si el
  // cliente editó la dirección, la orden usa la versión nueva (spec 010).
  const handleCheckout = async (address: ShippingAddress) => {
    if (stockWarnings.length > 0) return;

    if (!isAuth) {
      try {
        sessionStorage.setItem("buuh-pending-address", JSON.stringify(address));
      } catch { }
      toast.info("Inicia sesión o crea una cuenta para finalizar tu orden. ¡Tu carrito se guardará intacto!");
      router.push(loginUrl("/carrito"));
      return;
    }

    setIsProcessing(true);

    try {
      const data = await apiJson<{ id: string; total: number | string }>(`/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({ productId: item.id, quantity: item.quantity })),
          shipping_address: address,
        }),
      });

      try {
        sessionStorage.removeItem("buuh-pending-address");
      } catch { }

      toast.success(`¡Orden creada! Total: $${Number(data.total).toFixed(2)}`);
      clearCart();
      router.push(`/pedidos/${data.id}/pagar`);
    } catch (error) {
      if (error instanceof ApiError && error.body?.code === "OPEN_ORDER_EXISTS" && typeof error.body.orderId === "string") {
        setOpenOrderId(error.body.orderId);
        return;
      }
      toast.error(errorMessage(error, "Error al crear la orden"));
    } finally {
      setIsProcessing(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex-grow flex flex-col">
        <div className="flex flex-col items-center justify-center flex-grow pt-24 pb-16">
          <h1 className="font-oswald text-3xl uppercase mb-4">Tu Carrito está Vacío</h1>
          <Link
            href="/productos"
            className="bg-black text-white px-8 py-3 font-oswald uppercase text-sm tracking-wider hover:bg-neutral-900"
          >
            Volver a la Tienda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-grow flex flex-col">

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
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              {!isAuth && (
                <div className="p-4 bg-neutral-50 border border-neutral-200 text-neutral-700 rounded text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <span>
                    <strong>Comprando como invitado:</strong> Puedes gestionar tus piezas y calcular tu envío libremente.
                  </span>
                  <Link
                    href={loginUrl("/carrito")}
                    className="font-roboto font-bold uppercase tracking-wider underline text-black hover:text-brand flex-shrink-0"
                  >
                    Ya tengo cuenta →
                  </Link>
                </div>
              )}

              <h2 className="font-oswald text-2xl uppercase mb-6">Productos ({items.length})</h2>

              {priceChanges.length > 0 && (
                <div role="status" className="p-4 bg-blue-50 border border-blue-200 text-blue-900 rounded text-xs flex flex-col gap-2">
                  {priceChanges.map((change, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Info size={14} aria-hidden="true" className="flex-shrink-0" />
                      El precio de &ldquo;{change.name}&rdquo; cambió de ${change.from.toFixed(2)} a ${change.to.toFixed(2)}.
                    </div>
                  ))}
                </div>
              )}

              {items.map((item) => {
                const availableStock = stockFor(item.id, item.stock);
                return (
                  <div
                    key={item.id}
                    className="border border-neutral-200 p-6 flex gap-6 items-center hover:border-black transition relative"
                  >
                    <div className="w-28 h-28 bg-neutral-100 rounded-sm overflow-hidden flex-shrink-0">
                      {item.images_urls?.length > 0 ? (
                        // eslint-disable-next-line @next/next/no-img-element -- migración a next/image fuera de esta spec
                        <img src={imageSrc(item.images_urls[0])} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-neutral-500">
                          Sin Foto
                        </div>
                      )}
                    </div>

                    <div className="flex-grow">
                      <h3 className="font-oswald text-lg uppercase text-black">{item.name}</h3>
                      <p className="font-roboto text-xs text-neutral-500 uppercase tracking-widest mt-1">
                        {item.brand} | Talla: {item.size}
                      </p>
                      <p className="font-roboto text-sm text-neutral-500 mt-2">
                        ${Number(item.price).toFixed(2)} x {item.quantity}
                      </p>
                      {availableStock === 0 ? (
                        <div className="mt-2 flex items-center gap-2 text-xs text-red-600">
                          <AlertCircle size={14} aria-hidden="true" />
                          Producto agotado
                        </div>
                      ) : (
                        item.quantity > availableStock && (
                          <div className="mt-2 flex items-center gap-2 text-xs text-orange-700">
                            <AlertCircle size={14} aria-hidden="true" />
                            Stock insuficiente. Disponible: {availableStock}
                          </div>
                        )
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-4">
                      <p className="font-oswald text-lg font-bold">
                        ${(Number(item.price) * item.quantity).toFixed(2)}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remover ${item.name} del carrito`}
                        className="font-roboto text-[10px] text-red-600 uppercase tracking-widest hover:underline"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                );
              })}
            </motion.div>

            {/* FORMULARIO DE ENVÍO */}
            <ShippingForm
              formId={SHIPPING_FORM_ID}
              onSubmit={handleCheckout}
              onCostChange={setShippingCost}
              disabled={isProcessing}
            />
          </div>

          {/* RESUMEN */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="border border-neutral-200 rounded-lg p-8 bg-neutral-50/50 h-fit sticky top-32"
          >
            <h2 className="font-oswald text-2xl uppercase mb-8 pb-6 border-b border-neutral-200 text-black">Resumen</h2>

            <div className="space-y-4 mb-8">
              <div className="flex justify-between font-roboto text-sm">
                <span className="text-neutral-600">Subtotal</span>
                <span className="font-bold text-neutral-600">${subtotal.toFixed(2)}</span>
              </div>

              <div className="flex justify-between font-roboto text-sm">
                <span className="text-neutral-600">Envío</span>
                <span className={shippingCost !== null ? "font-bold text-green-700" : "text-neutral-500"}>
                  {shippingCost !== null ? `$${shippingCost.toFixed(2)}` : "Por confirmar"}
                </span>
              </div>

              <div className="border-t border-neutral-200 pt-4 mt-4 flex justify-between font-oswald text-xl">
                <span>Total</span>
                <span className="text-black">${total.toFixed(2)}</span>
              </div>
            </div>

            {stockWarnings.length > 0 && (
              <div role="alert" className="mb-4 p-4 bg-orange-50 border border-orange-200 text-orange-800 rounded text-xs flex flex-col gap-2">
                {stockWarnings.map((msg, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <AlertCircle size={14} aria-hidden="true" className="flex-shrink-0" />
                    {msg}
                  </div>
                ))}
                <div className="mt-2">Por favor ajusta tu carrito antes de continuar.</div>
              </div>
            )}

            {openOrderId && (
              <div role="alert" className="mb-4 p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded text-xs space-y-2">
                <p className="font-bold flex items-center gap-2">
                  <AlertCircle size={14} aria-hidden="true" className="flex-shrink-0" />
                  Ya tienes un pedido pendiente
                </p>
                <p>
                  Termínalo antes de hacer otro. Si no lo pagas, se cancela solo a las 24 horas. Si quieres cambiarlo,{" "}
                  <a href={whatsappUrl(`Hola, quiero cambiar mi pedido #${openOrderId.slice(0, 8).toUpperCase()}`)} target="_blank" rel="noopener noreferrer" className="underline font-bold">
                    escríbenos por WhatsApp
                  </a>
                  . Tu carrito se mantiene.
                </p>
                <Link href={`/pedidos/${openOrderId}`} className="inline-block font-roboto font-bold uppercase tracking-wider underline text-black hover:text-brand">
                  Ir a mi pedido →
                </Link>
              </div>
            )}

            {/* Único botón de confirmación: envía el formulario de envío (spec 010) */}
            <button
              type="submit"
              form={SHIPPING_FORM_ID}
              disabled={isProcessing || stockWarnings.length > 0}
              className="w-full py-4 font-oswald text-sm uppercase tracking-wider transition bg-brand text-white hover:bg-brand-dark disabled:bg-neutral-300 disabled:text-neutral-600 disabled:cursor-not-allowed"
            >
              {isProcessing
                ? "Procesando..."
                : stockWarnings.length > 0
                  ? "Corrige el stock"
                  : !isAuth
                    ? "Iniciar Sesión para Comprar"
                    : "Confirmar Compra"}
            </button>

            {!isAuth && (
              <p className="font-roboto text-[11px] text-neutral-500 text-center mt-3">
                Tus prendas y datos de envío se guardarán mientras inicias sesión.
              </p>
            )}

            <p className="font-roboto text-[11px] text-neutral-500 text-center mt-3">
              Las prendas se apartan cuando confirmamos tu pago.
            </p>

            {shippingCost === null && isAuth && (
              <p className="font-roboto text-[10px] text-neutral-500 uppercase tracking-widest text-center mt-4">
                Completa los datos de envío para continuar
              </p>
            )}
          </motion.div>
        </div>
      </section>

    </div>
  );
}
