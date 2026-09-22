# 006 — Color de marca (#7A0710) en acentos clave

**Estado:** Implementada
**Área:** frontend
**Autor:** Christian
**Fecha:** 2026-09-22

## Contexto y problema

Buuh tiene un color de marca definido, `#7A0710` (vino/burdeos oscuro), que hoy no existe en ningún lado del código — toda la UI es blanco/negro/neutral puro (Oswald + Roboto, `bg-black`/`text-black` para todo lo "importante"). El usuario confirmó, ante la pregunta de alcance, que quiere **acentos clave**: usar el color de marca en los puntos de mayor impacto visual, sin reemplazar el negro como base de la identidad.

## Alcance

**Incluye:**
- Token de color reutilizable (`brand` / `brand-dark`) definido una sola vez, no valores hardcodeados repetidos.
- Botones de conversión primaria de cada flujo: "Añadir al Carrito", "Confirmar Compra", "Entrar" (login), "Registrarme", "Publicar Producto" (admin).
- Precio destacado del producto (`$XX.XX`) en `ProductCard` y en el detalle de producto.
- Indicador de filtro/sección activa: el subrayado de categoría activa en el catálogo (`activeFilter` en `products/page.tsx`) y el guion animado de hover del navbar.
- Badge contador del carrito (círculo con el número de ítems) en el Navbar.

**NO incluye (explícitamente fuera de esta spec):**
- **Toasts.** El color de marca es un tono rojizo; usarlo para el toast de "éxito" competiría visualmente con el rojo semántico de "error" (`text-red-600` en `ToastContainer.tsx`) y confundiría al usuario sobre si algo salió bien o mal. Los toasts se quedan como están (negro=éxito, rojo=error, gris=info).
- **Botones/acciones destructivas** ("Remover", "Eliminar", "Cerrar Sesión"). Se quedan en el rojo semántico de Tailwind (`red-500`/`red-600`) que ya usan — mezclarlos con el vino de marca les quitaría la señal de "cuidado, esto borra algo".
- Rediseño de fondos, del negro como color base, o de cualquier otra parte de la UI no listada arriba.
- Panel de admin más allá del botón "Publicar Producto" — el resto del panel (tablas, sidebar) sigue neutral.

## Comportamiento esperado

- Como usuario, veo el color de marca en los botones principales de cada pantalla (comprar, confirmar, entrar, registrarme, publicar producto), y en el precio de los productos — el resto de la interfaz se mantiene igual.
- Como usuario, sigo distinguiendo claramente una acción destructiva (rojo Tailwind) de una acción de marca (vino), y un toast de error de uno de éxito.
- Como developer, cambio el color de marca en un solo lugar (`globals.css`) si algún día se actualiza, sin tener que buscar `#7A0710` hardcodeado por el código.

## Casos borde

- Estados `disabled` de los botones (ej. "Corrige el stock" en el carrito) deben seguir usando el gris neutral que ya tienen — el color de marca es solo para el estado habilitado/activo.
- Contraste: `#7A0710` sobre fondo blanco con texto blanco encima del botón debe cumplir contraste legible (se verifica visualmente al implementar).

## Contrato de API

No aplica.

## Modelo de datos

No aplica.

## Seguridad

No aplica — cambio puramente visual, sin tocar lógica de negocio, autenticación ni datos.

## Componentes afectados

- `shop-buuh-client/src/app/globals.css` — nuevo `@theme` con `--color-brand` y `--color-brand-dark`.
- `shop-buuh-client/src/app/cart/page.tsx` — botón "Confirmar Compra".
- `shop-buuh-client/src/app/login/page.tsx` — botón "Entrar".
- `shop-buuh-client/src/app/register/page.tsx` — botón "Registrarme".
- `shop-buuh-client/src/components/admin/ProductForm.tsx` — botón "Publicar Producto"/"Guardar Cambios".
- `shop-buuh-client/src/components/ProductCard.tsx` — precio y botón "Añadir al Carrito".
- `shop-buuh-client/src/app/products/[slug]/page.tsx` — precio y botón "Añadir al Carrito" del detalle.
- `shop-buuh-client/src/app/products/page.tsx` — indicador de filtro activo.
- `shop-buuh-client/src/components/Navbar.tsx` — guion de hover activo, badge del carrito.

## Criterios de aceptación

- [x] `bg-brand`, `text-brand`, `border-brand` (y sus variantes `-dark` para hover) están disponibles como clases de Tailwind sin repetir el hex en ningún componente. (`@theme` en `globals.css`)
- [x] Los botones listados en "Alcance" usan el color de marca en su estado normal y una variante más oscura en `hover`.
- [x] El precio de producto se ve en color de marca en catálogo (`ProductCard`) y detalle (`products/[slug]`). *(Home usa `ProductCard` también, así que queda cubierto — no tenía precio propio fuera de esa tarjeta.)*
- [x] El filtro activo del catálogo y el hover del navbar usan el color de marca en vez de negro.
- [x] El badge del carrito usa el color de marca.
- [x] Ningún toast, botón destructivo, ni estado `disabled` cambió de color (verificado por inspección — no se tocó `ToastContainer.tsx` ni las clases `red-*`/`neutral-*` de disabled).
- [x] `npm run build` del frontend compila sin errores, verificado también con el navegador en vivo (catálogo y detalle de producto contra el backend real).

## Fuera de alcance / futuro

- Aplicarlo a fondos, al panel de admin completo, o reemplazar el negro como color dominante — se evalúa como spec aparte si se decide ir más lejos.
