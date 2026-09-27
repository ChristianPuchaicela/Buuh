# 011 — Tipografía de marca y tarjeta de producto usable en móvil

**Estado:** Implementada — verificación manual (2026-09-27). Aprobada el mismo día con D1 = (a) fotos de producto a color siempre, B/N solo en imágenes editoriales; D2 = Roboto para el texto corrido. Faltan tests automatizados (spec 005).
**Área:** frontend
**Autor:** Christian (borrador: Claude)
**Fecha:** 2026-09-27

## Contexto y problema

1. **La tipografía de marca no existe.** El diseño está pensado para Oswald (titulares condensados) + Roboto (texto), como describe la spec 006. Sin embargo, las clases `font-oswald` y `font-roboto`, usadas en 25 archivos, **no están definidas** en `globals.css` ni cargadas con `next/font`. Tailwind las ignora y todo el sitio se ve en Inter (verificado con `getComputedStyle` el 2026-09-27: el h1 de la home es `Inter`). Además, `globals.css` declara `font-family: Arial` en el `body`, lo que es código muerto porque lo pisa `inter.className`.
2. **Las fotos de producto solo toman color con hover.** Tarjeta, ficha de producto y hero usan `grayscale` + `group-hover:grayscale-0`. En móvil y tablet no existe el hover, así que **el cliente nunca ve el color real de la prenda**, un dato decisivo en moda.
3. **Las acciones de la tarjeta son invisibles en táctil y con teclado.** "+ Carrito" y el corazón de wishlist tienen `opacity-0 group-hover:opacity-100`. En táctil no aparecen; con teclado reciben foco sin verse.
4. **La tarjeta es HTML inválido.** Los `<button>` están anidados dentro de un `<a>`, lo que confunde a los lectores de pantalla y hace ambiguo el clic.
5. **No hay confirmación al agregar al carrito desde la tarjeta** (lo admite el comentario en `ProductCard.tsx:70`).
6. **La tarjeta falla con datos parciales.** La wishlist le pasa un producto sin `stock` ni `brand`, y con `stock` undefined se saltan las validaciones del carrito.
7. **`img { will-change: filter }` global** convierte cada imagen en una capa de GPU (memoria en móviles con grids largos).

## Decisiones pendientes

- **D1. Blanco y negro.**
  - (a) Fotos de producto **a color siempre** y el B/N queda solo en imágenes editoriales (hero, `/sell`). **Recomendada:** el color es información de compra.
  - (b) B/N con color al hover solo en dispositivos con hover (`@media (hover:hover)`) y color siempre en táctil.
  - (c) Mantener como está (no recomendado).
- **D2. Fuente del texto corrido.** Roboto en todo el texto (consistente con la spec 006, **recomendada**), o conservar Inter para el texto y usar Oswald solo en titulares.

## Alcance

**Incluye:**
- Cargar **Oswald** (400/500/700) y **Roboto** (400/500/700/900) con `next/font/google`, autoalojadas en build (compatible con la CSP actual `font-src 'self'`), con `display: swap`.
- Declarar `--font-oswald` y `--font-roboto` en el `@theme` de Tailwind para que `font-oswald`/`font-roboto` funcionen, y fijar la fuente base del `body` según D2. Quitar Inter si D2 = Roboto, y quitar el `font-family: Arial` muerto.
- `ProductCard` reestructurada: `<article>` con un enlace (imagen + nombre) y los botones como hermanos del enlace, no hijos.
- Acciones siempre visibles en dispositivos sin hover. En desktop pueden aparecer con hover, pero **también con `:focus-within`/`:focus-visible`**.
- Botón de wishlist con `aria-pressed` y nombre accesible ("Agregar X a favoritos" / "Quitar X de favoritos").
- Toast "Agregado al carrito" al agregar desde la tarjeta y desde la ficha (se unifica: la ficha deja de usar su propio mensaje verde).
- Tratamiento de color de las fotos según D1, en tarjeta, ficha, carrito y órdenes.
- La wishlist pasa a la tarjeta un producto con `stock`. Si el endpoint no lo trae, la tarjeta no muestra "+ Carrito" (enlaza a la ficha) en vez de agregar sin validar.
- Quitar la regla global `img { will-change; backface-visibility }`.

**NO incluye (explícitamente fuera de esta spec):**
- Migrar a `next/image` (spec de performance/SSR).
- Galería de imágenes en la ficha.
- Design tokens completos (escala tipográfica, radios, componente `Button`); spec de design system.
- Cambios de copy o idioma.

## Comportamiento esperado

- Como **visitante**, los titulares ("SECOND LIFE", "CATÁLOGO", nombres de producto) se ven en Oswald condensada y el texto en la fuente de D2, en todas las páginas.
- Como **cliente en móvil**, veo cada prenda a color (según D1) y los botones de favorito y "+ Carrito" siempre visibles en la tarjeta.
- Como **cliente con teclado**, al tabular por el catálogo el foco pasa por el enlace del producto, el corazón y "+ Carrito", todos visibles con anillo de foco.
- Como **cliente**, al tocar "+ Carrito" veo el toast "Agregado al carrito" y el contador del navbar sube.
- Como **usuario de lector de pantalla**, cada tarjeta se anuncia como un artículo con el nombre, la marca, el precio y botones con nombre claro.

## Casos borde

- **La fuente tarda o falla en cargar:** `display: swap` con una fallback métrica ajustada (la genera `next/font`); no hay texto invisible.
- **Producto agotado:** el overlay "Agotado" se mantiene, sin "+ Carrito"; el corazón sigue disponible.
- **Invitado toca el corazón o "+ Carrito":** va a `/login?returnUrl=<ruta actual>` (usa el mecanismo de la spec 010 si ya está implementada; si no, redirige como hoy).
- **Doble toque rápido en "+ Carrito":** se respeta el tope de stock de `cart.store` y el toast avisa "No hay más unidades disponibles" en vez de fallar en silencio (hoy es un `console.warn`).
- **Nombres largos:** se truncan a dos líneas (`line-clamp-2`) según el ancho real, no con `max-w-[150px]` fijo.

## Contrato de API

No aplica. (Si el endpoint de wishlist no devuelve `stock`, la tarjeta degrada como se describe; ampliar el endpoint queda como mejora.)

## Modelo de datos

No aplica.

## Seguridad

No aplica en lo funcional: es un cambio de presentación y markup, sin datos ni endpoints nuevos. Las fuentes se autoalojan en build, sin peticiones a Google en runtime, así que no cambia la CSP ni se envía información del visitante a terceros.

## Componentes afectados

- Frontend:
  - `app/layout.tsx`, `app/globals.css`.
  - `components/ProductCard.tsx`, `components/FeaturedSection.tsx`, `app/products/page.tsx`, `app/products/[slug]/page.tsx`, `app/profile/wishlist/page.tsx`, `store/cart.store.ts` (valor de retorno de `addItem` para el toast).
  - Imágenes en `app/cart/page.tsx`, `app/orders/**`, `app/page.tsx`, `app/sell/page.tsx` según D1.

## Criterios de aceptación

Verificados el 2026-09-27 en el stack de Docker local. El estado táctil se probó con emulación móvil (`pointer: coarse`) y el de escritorio con mouse (`pointer: fine`).

- [x] `getComputedStyle` de un elemento `font-oswald` devuelve la familia Oswald, y de `font-roboto` la familia Roboto.
- [x] El `body` usa la fuente elegida en D2 (Roboto) y no queda `font-family: Arial` en `globals.css`.
- [x] No hay peticiones a `fonts.googleapis.com` ni `fonts.gstatic.com` en runtime (fuentes servidas desde `/_next/static/media`).
- [x] En viewport 375 px con emulación táctil, las fotos de producto se ven a color (según D1) y los botones de favorito y "+ Carrito" son visibles sin interacción. *(Verificado en la tarjeta de la home. El catálogo usa el mismo componente; no se pintó en la prueba porque el panel oculto congela su `AnimatePresence`, ver spec 010.)*
- [x] La tarjeta no contiene elementos interactivos anidados. *(Verificado por DOM: no hay `a button` ni `button a`. axe no se pudo inyectar por la CSP.)*
- [x] Tabulando por el catálogo, el foco es visible en el enlace, el corazón y "+ Carrito" de cada tarjeta. *(El enlace de la imagen es un duplicado con `tabIndex=-1` y `aria-hidden`: el foco pasa por el nombre, el corazón y "+ Carrito".)*
- [x] Agregar al carrito desde la tarjeta muestra el toast "Agregado al carrito". *(Texto final: "<nombre> agregado al carrito".)*
- [x] Agregar por encima del stock muestra un toast de aviso y no modifica la cantidad.
- [x] Desde la wishlist no se puede agregar al carrito un producto sin información de stock. *(Simulado: la tarjeta muestra solo el corazón y enlaza a la ficha. El backend real sí devuelve `stock`, así que en la práctica la wishlist ofrece "+ Carrito".)*
- [x] `globals.css` no contiene `will-change` global sobre `img`.

## Cambios respecto al borrador

- Las acciones de la tarjeta usan la variante `pointer-fine:` de Tailwind: ocultas hasta hover o foco solo con mouse, y siempre visibles en táctil (más preciso que `hover:hover`, que algunos móviles reportan mal).
- La ficha de producto usa el mismo toast que la tarjeta en vez de su mensaje verde propio. Su imagen de respaldo dejó de apuntar a via.placeholder.com (servicio discontinuado) y usa `/placeholder.jpg`, que **todavía no existe** en `public/` (hallazgo I1 de la auditoría, pendiente).
- El hero de la home, `/sell` y `StorySection` conservan el blanco y negro (imágenes editoriales, D1 = a).
- Invitado que toca el corazón o "+ Carrito": va a `/login?returnUrl=<ruta actual>` (mecanismo de la spec 010).

## Fuera de alcance / futuro

- `next/image` con AVIF/WebP y `sizes` (performance).
- Galería y zoom en la ficha de producto.
- Escala tipográfica y design system completo.
