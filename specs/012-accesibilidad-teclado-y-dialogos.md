# 012 — Accesibilidad: teclado, diálogos y landmarks

**Estado:** Implementada — verificación manual (2026-09-27). Faltan tests automatizados (Playwright + axe, spec 005).
**Área:** frontend
**Autor:** Christian (borrador: Claude)
**Fecha:** 2026-09-27

## Contexto y problema

La spec 007 (implementada) resolvió los hallazgos automáticos tipo WAVE: nombres accesibles, contraste y orden de encabezados. La auditoría manual del 2026-09-27 encontró problemas que axe no detecta bien y que **impiden usar la tienda sin mouse**. No son regresiones de la 007: están fuera de su alcance.

1. **No se puede pagar con teclado.** En `orders/[id]/pay/page.tsx:167` el input de archivo tiene la clase `hidden` (`display:none`), así que no recibe foco.
2. **Diálogos sin semántica ni control de foco.**
   - Menú móvil (`Navbar.tsx`), modal de orden del admin (`admin/orders/page.tsx`) y drawer del admin (`admin/layout.tsx`): sin `role="dialog"`, `aria-modal`, foco atrapado, cierre con Escape ni devolución del foco.
   - El botón de cerrar del modal no tiene nombre accesible.
   - El drawer del admin, oculto con `translate`, sigue siendo tabulable en móvil.
   - El botón hamburguesa no expone `aria-expanded`/`aria-controls`.
3. **Tarjetas clicables no accesibles.** "Mis órdenes" (`profile/orders/page.tsx:106`) y las órdenes del admin (`admin/orders/page.tsx:449`) son `div onClick`: no son alcanzables con teclado ni se anuncian como enlaces o botones.
4. **Radios ocultos en `ProductForm`.** Los radios de género usan `hidden` y no tienen `checked`: el admin no puede elegir género con teclado.
5. **Errores que no se anuncian.** Los mensajes de error de login y registro aparecen sin `role="alert"`. Los inputs no tienen `autocomplete` (`email`, `current-password`, `new-password`, `name`), lo que rompe gestores de contraseñas y autocompletado (WCAG 1.3.5).
6. **Landmarks rotos.** En todas las páginas públicas `Navbar` y `Footer` están dentro de `<main>` (el footer deja de ser `contentinfo`). Las páginas del admin anidan `<main>` dentro del `<main>` del layout.
7. **Sin soporte de `prefers-reduced-motion`.** Hay animaciones de entrada en casi todas las secciones, el menú y el hero (WCAG 2.3.3).
8. **Toasts.** Se cierran a los 5 s sin pausa en hover o foco (WCAG 2.2.1) y los errores usan `role="status"` en lugar de `alert`.
9. **Objetivos táctiles pequeños** (medidos a 375 px): carrito 20×20, enviar newsletter 14×15, redes sociales 18×18 (mínimo WCAG 2.5.8: 24×24).
10. **Sin enlace "Saltar al contenido".**
11. **Emojis como contenido** en encabezados y botones del admin y del pago ("⚠️ Requieren Atención", "✓ Enviar", "⏳"): los lectores los leen en voz alta.

## Alcance

**Incluye:**
- Input de archivo del pago con `sr-only` (enfocable) y el `<label>` estilizado con indicador de foco visible (`focus-within`).
- Un hook `useDialog` reutilizable (`lib/use-dialog.ts`; foco inicial, foco atrapado, Escape, clic fuera, devolución del foco al disparador, `role="dialog"`, `aria-modal`, `aria-labelledby`), aplicado al menú móvil, al modal de orden del admin y al drawer del admin.
- `aria-expanded` y `aria-controls` en la hamburguesa del navbar y del admin.
- Drawer del admin cerrado con `inert` en móvil (no tabulable).
- Tarjetas de órdenes como `<Link>` (cliente) y `<button>` (admin).
- Radios de género enfocables (`sr-only` + estilos de foco) y con `checked` controlado.
- `autocomplete` en login y registro y `role="alert"` en sus mensajes de error.
- Landmarks correctos: route group `app/(shop)/layout.tsx` que renderiza `Navbar` + `<main id="contenido">` + `Footer`. Las páginas dejan de incluir `Navbar`/`Footer` y su propio `<main>`. Las páginas del admin usan `<div>`.
- Enlace "Saltar al contenido" como primer elemento enfocable.
- `<MotionConfig reducedMotion="user">` en el layout raíz.
- Toasts: pausa del temporizador en hover o foco, `role="alert"` para errores y `role="status"` para éxito/info.
- Áreas táctiles mínimas de 24×24 (idealmente 44×44) en íconos del navbar, el newsletter y las redes, sin cambiar el tamaño visual del ícono (padding).
- Emojis decorativos reemplazados por íconos lucide con `aria-hidden`.

**NO incluye (explícitamente fuera de esta spec):**
- Labels visibles en login y registro (la spec 007 decidió `aria-label` para no tocar el diseño; se mantiene).
- Formulario de envío (`ShippingForm`): se resuelve en la spec 010.
- Tarjeta de producto (botones anidados y foco invisible): se resuelve en la spec 011.
- Tamaños de texto de 9–10 px y contraste de verdes y naranjas: spec de design system.
- Tests automatizados de accesibilidad en CI (spec 005).

## Comportamiento esperado

- Como **usuario de teclado**, puedo completar el flujo entero sin mouse: home → catálogo → producto → carrito → envío → confirmar → subir comprobante.
- Como **usuario de teclado** en móvil o tablet, abro el menú con Enter y el foco va al primer enlace. Tab no sale del menú, Escape lo cierra y el foco vuelve a la hamburguesa.
- Como **admin**, abro una orden con Enter, recorro el modal con Tab sin salirme, lo cierro con Escape y vuelvo a la misma tarjeta.
- Como **usuario de lector de pantalla**, escucho "diálogo, Orden #XXXX" al abrir el modal. Los errores de login se anuncian al aparecer y la navegación por landmarks encuentra banner, navegación, principal y contentinfo.
- Como **usuario con "reducir movimiento" activado** en el sistema, las secciones aparecen sin desplazamientos animados.
- Como **usuario**, al pasar el mouse o enfocar un toast, no se cierra mientras lo leo.

## Casos borde

- **Diálogo abierto al cambiar de ruta** (botón atrás): se cierra y se restaura el scroll del `body` (hoy el `overflow: hidden` puede quedar pegado).
- **Diálogo sin elementos enfocables:** el foco va al contenedor del diálogo (`tabIndex=-1`).
- **Varios toasts:** la pausa aplica al toast enfocado o bajo el mouse, no a todos.
- **Navegadores sin soporte de `inert`:** se añade `aria-hidden` + `tabIndex=-1` a los enlaces del drawer cerrado como respaldo.
- **Rutas fuera del grupo `(shop)`** (admin, login, registro): login y registro entran al grupo; admin conserva su layout propio. Se verifica que ninguna página quede con Navbar duplicada o sin Navbar.

## Contrato de API

No aplica.

## Modelo de datos

No aplica.

## Seguridad

No aplica: cambio de markup, foco y estilos, sin lógica de negocio ni datos. El route group `(shop)` no cambia URLs ni rutas protegidas.

## Componentes afectados

- Frontend:
  - Nuevos `lib/use-dialog.ts`, `components/SkipLink.tsx`, `components/Providers.tsx`, `app/(shop)/layout.tsx` (con las páginas públicas movidas al grupo, sin cambiar URLs).
  - `components/Navbar.tsx`, `components/Footer.tsx`, `components/ToastContainer.tsx`, `app/layout.tsx`.
  - `app/admin/layout.tsx`, `app/admin/orders/page.tsx`, `app/admin/**/page.tsx` (`<main>` → `<div>`).
  - `app/profile/orders/page.tsx`, `app/orders/[id]/pay/page.tsx`, `components/admin/ProductForm.tsx`, `app/login/page.tsx`, `app/register/page.tsx`.

## Criterios de aceptación

Verificados el 2026-09-27 en el stack de Docker local, con teclado real (Tab, Shift+Tab, Enter, Escape, flechas) donde fue posible. Para el admin se simuló el rol ADMIN y una orden en el navegador (la base local no tiene órdenes); no se modificó la base de datos.

- [x] El input de archivo del pago recibe foco con Tab, muestra un indicador de foco visible y abre el selector con Enter/Espacio. *(Foco y anillo verificados; la apertura del selector nativo no se puede observar desde la herramienta.)*
- [x] Menú móvil, modal de orden y drawer del admin: Tab no sale del diálogo abierto, Escape lo cierra y el foco vuelve al disparador.
- [x] axe no reporta `aria-dialog-name`, `button-name`, `nested-interactive` ni `landmark-*` en home, catálogo, carrito, perfil, órdenes y admin. *(axe no se pudo inyectar: la CSP bloquea scripts externos y no es dependencia del proyecto. Se verificó a mano: los diálogos tienen nombre, los botones de ícono tienen `aria-label`, hay un único `<main>` y `nav`/`footer` quedan fuera. `nested-interactive` sigue en `ProductCard` hasta la spec 011.)*
- [x] Con el drawer del admin cerrado en móvil, Tab no enfoca sus enlaces.
- [x] Las tarjetas de "Mis órdenes" y del admin se activan con Enter.
- [x] En `ProductForm` se elige el género con flechas o Tab + Espacio y el radio seleccionado tiene `checked`.
- [x] Los inputs de login tienen `autocomplete="email"` y `"current-password"`; los de registro `"name"`, `"email"` y `"new-password"`.
- [x] Los errores de login y registro tienen `role="alert"`.
- [x] Cada página tiene exactamente un `<main>`, y `<nav>` y `<footer>` están fuera de él.
- [x] El primer Tab en cualquier página enfoca "Saltar al contenido" y al activarlo el foco va al `<main>`.
- [ ] Con `prefers-reduced-motion: reduce` emulado, no hay animaciones de desplazamiento (`transform`) al cargar la home. *(Implementado con `<MotionConfig reducedMotion="user">` en el layout raíz; no verificado en navegador: la herramienta de pruebas no permite emular `prefers-reduced-motion`.)*
- [x] Un toast no desaparece mientras tiene el mouse encima o el foco; los de error tienen `role="alert"`. *(Verificado con mouse real: persiste con hover a los 7 s y al salir se cierra con el tiempo restante.)*
- [x] A 375 px, carrito, enviar newsletter e íconos de redes tienen área clicable ≥ 24×24. *(36×36, 30×31 y 30×30. Los enlaces de texto de 15 px de alto del footer y los filtros cumplen por la excepción de espaciado de WCAG 2.5.8: hay 20 px o más entre objetivos.)*
- [x] No quedan emojis como contenido en encabezados ni botones de admin y pago.

## Cambios respecto al borrador

- `Dialog` pasó de componente a hook (`useDialog`): los tres diálogos tienen estructuras muy distintas (menú animado de pantalla completa, modal centrado y drawer que en escritorio es una barra fija), y un hook aplica el comportamiento sin imponer markup.
- Menú móvil: la hamburguesa (que hace de botón "cerrar") forma parte del ciclo de Tab. El menú se cierra solo si cambia la ruta (estado derivado de la ruta, sin efecto). El ícono de Instagram pasó a ser un enlace real; el de Facebook quedó decorativo (`aria-hidden`) porque no tiene URL (auditoría U7).
- Se quitó el texto decorativo `fixed` del login ("Buuh Sostenibilidad © 2025"): con el Footer ahora presente en la página se le superponía.
- El contenedor de toasts ya no se sale de la pantalla a 375 px (hallazgo R7 de la auditoría, corregido de paso).
- En `/orders/[id]/pay` el input acepta solo imágenes y se quitaron "PDF" y "arrastra" del texto: el backend rechaza PDF y no hay soporte de arrastrar (se adelanta un punto de la spec 008).
- El input de número de rastreo del modal admin recibió `aria-label`.

## Fuera de alcance / futuro

- Labels visibles en todos los formularios.
- Escala tipográfica mínima de 12 px y revisión de contraste de colores semánticos.
- Tests de accesibilidad automatizados (Playwright + axe) en CI.
