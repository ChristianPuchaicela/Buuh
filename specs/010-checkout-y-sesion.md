# 010 — Checkout y sesión robustos

**Estado:** Implementada — verificación manual (2026-09-27). Faltan tests automatizados: el stack de tests de frontend depende de la spec 005.
**Área:** frontend
**Autor:** Christian (borrador: Claude)
**Fecha:** 2026-09-27

## Contexto y problema

La auditoría de frontend del 2026-09-27 encontró fallas que hacen perder compras o dejan al usuario atascado:

1. **La sesión expirada vacía el carrito.** El JWT dura 1 h. Cuando expira, `apiFetch` hace `logout()`; `CartSync` ve `user = null` y llama `syncOwner(null)`, que vacía el carrito. El login después redirige a `/` y no de vuelta al carrito. Un cliente que tarda en completar el envío pierde todo.
2. **El CTA del producto no funciona para invitados.** En `products/[slug]/page.tsx:136` el botón está `disabled` cuando no hay sesión, pero la redirección a login está en su `onClick`: "Inicia sesión para comprar" no hace nada.
3. **La dirección confirmada queda obsoleta.** `ShippingForm` tiene su propio botón "Continuar con el pago" que entrega la dirección al carrito. Si el cliente la edita después, el carrito sigue usando la versión anterior y la orden se crea con la dirección vieja. Además hay dos botones seguidos ("Continuar con el pago" y "Confirmar compra") y no queda claro cuál paga.
4. **Pantallas en blanco o carga infinita.** Varias páginas hacen `res.json()` sin revisar `res.ok` y guardan el objeto de error como si fuera una lista. `.map`/`.filter` lanzan TypeError y, como no existe `app/error.tsx`, la pantalla queda en blanco. Casos: `profile/orders`, `products`, `admin/page`, `admin/orders`, `admin/products`. `profile/orders` sin sesión se queda en "Cargando..." para siempre. En la home, carga, vacío y error muestran el mismo "Explorando el inventario...".
5. **Precio del carrito desactualizado.** El carrito muestra el precio guardado al agregar. El backend cobra el precio actual (`create-order` lo toma de la base de datos), así que el total mostrado puede no coincidir con el cobrado.
6. **Formulario de envío poco accesible.** Los `<label>` no están asociados a su input (sin `htmlFor`/`id`), no hay `autocomplete` y los errores no se anuncian. Como esta spec reescribe el formulario, estos puntos se resuelven aquí y no en la spec 012.

## Alcance

**Incluye:**
- Distinguir **cierre de sesión voluntario** de **sesión expirada**. Solo el voluntario vacía el carrito; al expirar, el carrito se conserva y se reasocia si vuelve a entrar la misma cuenta.
- `returnUrl` en todas las redirecciones a `/login` (expiración, guardas de páginas privadas, CTA de producto, carrito). Tras el login se vuelve a esa ruta.
- CTA de producto para invitados como enlace a `/login?returnUrl=/products/<slug>`.
- `ShippingForm` como `<form>` controlado único, sin botón propio. "Confirmar compra" valida y envía los datos **vigentes** en ese momento.
- Validación en cliente de email y teléfono, errores por campo, labels asociados, `autocomplete` y errores anunciados (`aria-invalid`, `aria-describedby`, `role="alert"` en el resumen).
- `apiFetch` que lanza un error tipado cuando `!res.ok` (con el mensaje del backend) y agrega `Authorization` automáticamente si hay token.
- Tres estados explícitos (cargando / vacío / error con "Reintentar") en home, catálogo, `profile/orders` y las listas del admin.
- `app/error.tsx`, `app/global-error.tsx` y `app/not-found.tsx`.
- Guarda de autenticación reutilizable (`RequireAuth`) que espera la hidratación del store y redirige con `returnUrl`. Se usa en `profile`, `profile/orders`, `profile/wishlist`, `orders/[id]`, `orders/[id]/pay` y `cart`.
- La revalidación del carrito actualiza también el **precio** y avisa si cambió ("El precio de X cambió de $A a $B").
- Corregir la mutación directa de `hasHydrated` en `auth.store.ts` y no persistir ese campo.

**NO incluye (explícitamente fuera de esta spec):**
- Carrito para invitados (hoy se exige login para agregar; queda para una spec de conversión).
- Refresh tokens o sesiones más largas (requiere cambio en backend).
- Mover el token a cookie httpOnly (seguridad, spec propia).
- Migrar páginas a Server Components (spec de SSR/SEO).
- Métodos de pago (specs 008 y 009).

## Comportamiento esperado

- Como **cliente**, si mi sesión expira mientras lleno el envío, veo "Tu sesión expiró. Inicia sesión de nuevo", llego al login y, al entrar con la misma cuenta, vuelvo a `/cart` con mis productos intactos.
- Como **cliente**, si cierro sesión desde el menú, el carrito se vacía (privacidad en computadoras compartidas).
- Como **cliente**, si entra otra cuenta en el mismo navegador, no ve mi carrito.
- Como **invitado** en la ficha de un producto, el botón "Inicia sesión para comprar" me lleva al login y después vuelvo al mismo producto.
- Como **cliente** en el carrito, completo un solo formulario de envío. El costo de envío se actualiza al elegir ciudad. "Confirmar compra" valida el formulario al pulsarlo: si hay errores los muestra por campo y lleva el foco al primero; si es válido, crea la orden con los valores que hay en ese momento. El botón solo se deshabilita mientras se procesa o si hay problemas de stock (un botón deshabilitado por formulario inválido no explica por qué). Si cambio cualquier campo, la orden usa el valor nuevo.
- Como **cliente**, si pongo un email o teléfono inválido, veo el error debajo del campo y el foco va al primer campo con error.
- Como **usuario**, si la API falla, veo un mensaje claro con "Reintentar" en lugar de una pantalla blanca o una carga infinita.
- Como **usuario**, en una URL que no existe veo una página 404 con navegación de la tienda.

## Casos borde

- **`returnUrl` malicioso** (`//evil.com`, `https://evil.com`, `javascript:`): se ignora y se redirige a `/` (sin open redirect). Solo se aceptan rutas relativas que empiezan con una sola `/`.
- **Expiración con varias llamadas en paralelo:** varios 401 al mismo tiempo producen un solo toast y una sola redirección.
- **401 en `/auth/login`** (credenciales incorrectas): no se trata como expiración (comportamiento actual, se mantiene).
- **La sesión expira y entra otra cuenta:** el carrito se vacía (el dueño es distinto).
- **Producto del carrito borrado o sin stock:** se mantiene la advertencia actual y el botón deshabilitado.
- **Precio cambia entre la revalidación y la confirmación:** el backend cobra el precio vigente; la pantalla de pago muestra el total real que devuelve el backend.
- **Doble clic en "Confirmar compra":** sigue protegido por `isProcessing`.
- **Falla al cargar provincias o ciudades:** error bajo el select con "Reintentar"; no se puede confirmar sin ciudad.
- **Hidratación:** las guardas no redirigen antes de que el store termine de leer `localStorage` (evita expulsar a un usuario con sesión).

## Contrato de API

No aplica: no hay endpoints nuevos ni cambios de contrato. Se consume lo existente (`POST /orders`, `GET /products/:slug`, `GET /shipping/*`).

## Modelo de datos

No aplica en el backend. En el frontend:
- `auth.store`: `logout(reason: 'user' | 'expired')`. `hasHydrated` sale del estado persistido (`partialize`).
- `cart.store`: `ownerId` se conserva cuando la sesión expira; solo se vacía si el nuevo usuario es distinto o si el cierre fue voluntario.

## Seguridad

- **Open redirect:** `returnUrl` se valida (solo rutas internas relativas) antes de usarse. Caso cubierto por un criterio de aceptación.
- **Privacidad del carrito:** el cierre de sesión voluntario lo vacía y el cambio de cuenta también; solo la expiración lo conserva, y solo para la misma cuenta.
- **Token:** `apiFetch` centraliza el header `Authorization`. No cambia dónde se guarda el token (sigue en `localStorage`; su migración es otra spec).
- **Datos del formulario:** la validación en cliente es solo UX; el backend ya valida con `ShippingAddressDto` (`IsEmail`, etc.) y sigue siendo la fuente de verdad.
- **Auditoría y rate limiting:** no aplica (sin endpoints nuevos).

## Componentes afectados

- Frontend:
  - `lib/api.ts`, `store/auth.store.ts`, `store/cart.store.ts`, `components/CartSync.tsx`.
  - Nuevos `components/RequireAuth.tsx`, `lib/safe-return-url.ts`, `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`.
  - `components/ShippingForm.tsx`, `app/cart/page.tsx`, `app/login/page.tsx`, `app/products/[slug]/page.tsx`, `app/page.tsx`, `components/FeaturedSection.tsx`, `app/products/page.tsx`.
  - `app/profile/**`, `app/orders/**`, `app/admin/page.tsx`, `app/admin/orders/page.tsx`, `app/admin/products/page.tsx`.
- Backend: sin cambios.

## Criterios de aceptación

Verificados el 2026-09-27 en el stack de Docker local (`localhost:3002` + backend real), con una cuenta de prueba local. Las respuestas de envío y de `POST /orders` se simularon en el navegador para no crear órdenes reales.

- [x] Con productos en el carrito, simular un 401 (token expirado) → login con la misma cuenta → vuelve a `/cart` con los mismos productos. *(Verificado con `/profile/orders` como página de origen; el mecanismo `returnUrl` es el mismo.)*
- [x] Cerrar sesión desde el menú vacía el carrito.
- [x] Iniciar sesión con otra cuenta en el mismo navegador muestra el carrito vacío. *(Simulado cambiando `ownerId` en el storage.)*
- [x] En la ficha de producto, un invitado hace clic en el CTA, llega a `/login?returnUrl=/products/<slug>` y tras el login vuelve al producto.
- [x] `returnUrl=//evil.com` y `returnUrl=https://evil.com` redirigen a `/`.
- [x] Editar la dirección después de completar el formulario y confirmar envía la dirección nueva en `POST /orders`.
- [x] Solo existe un botón de confirmación en el carrito.
- [x] Cada input de `ShippingForm` tiene un label asociado (clic en el label enfoca el input) y el `autocomplete` correcto (`name`, `email`, `tel`, `address-line1`, `postal-code`).
- [x] Un email inválido muestra el error bajo el campo, con `aria-invalid="true"`, y el foco va a ese campo.
- [x] Con la API respondiendo 500, home, catálogo, `profile/orders` y las listas del admin muestran un estado de error con "Reintentar", sin TypeError en consola. *(Visual en la home. En el catálogo se confirmó que el estado pasa a `error`; el panel de pruebas estaba oculto y framer-motion no completa la animación de salida sin `requestAnimationFrame`. En `profile/orders` y admin: mismo patrón, revisado por código.)*
- [x] `profile/orders` sin sesión redirige a `/login?returnUrl=/profile/orders`.
- [x] Una URL inexistente muestra `not-found.tsx` con Navbar y Footer y responde 404.
- [x] Si el precio de un producto del carrito cambió en el backend, el carrito muestra el precio nuevo y un aviso.
- [x] ESLint no reporta errores en los archivos tocados.

## Cambios respecto al borrador

- El aviso "Tu sesión expiró" lo muestra la página de login (`/login?...&expired=1`), no un toast: el toast se perdía con la recarga completa que hace `apiFetch` al redirigir.
- "Confirmar compra" valida al pulsarlo en vez de estar deshabilitado mientras el formulario sea inválido (ver "Comportamiento esperado").
- `RequireAuth` también protege `app/admin/layout.tsx` (rol `ADMIN`), lo que eliminó la verificación manual con `setState` en efecto.
- `register` conserva el `returnUrl` con el que llegó desde el login.

## Fuera de alcance / futuro

- Carrito para invitados y login solo al pagar.
- Refresh token o renovación silenciosa de sesión.
- Token en cookie httpOnly + CSP con nonce.
- Guardar direcciones del perfil para autocompletar.
