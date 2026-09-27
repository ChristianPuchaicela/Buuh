# 007 — Accesibilidad (hallazgos tipo WAVE)

**Estado:** Implementada
**Área:** frontend
**Autor:** Christian
**Fecha:** 2026-09-22

## Contexto y problema

Auditoría con axe-core (mismo motor de reglas WCAG que usa WAVE) sobre home, catálogo, login, registro, detalle de producto y carrito encontró 7 problemas reales, documentados en la conversación: botones/enlaces sin texto accesible, formularios sin `<label>`, un fondo casi negro que aparece cuando el sistema prefiere modo oscuro (CSS de boilerplate sin limpiar, ningún componente diseñado para eso), texto secundario con contraste insuficiente incluso en modo claro, y jerarquía de encabezados rota.

## Alcance

**Incluye:**
1. `aria-label` en botones/enlaces solo-ícono (menú hamburguesa, enviar newsletter, carrito, Instagram, Facebook).
2. `aria-label` en todos los inputs que hoy dependen solo de `placeholder` (login, registro, newsletter, `ProductForm`, `ShippingForm`).
3. Eliminar el bloque `@media (prefers-color-scheme: dark)` de `globals.css` — nada en la app está diseñado para modo oscuro, dejarlo a medias es peor que no tenerlo.
4. Subir el contraste del texto secundario: `text-neutral-300`/`text-neutral-400` → `text-neutral-500` (4.74:1, pasa AA) en los lugares detectados por el escaneo, ajustando los `hover:` correspondientes para que sigan siendo distinguibles.
5. Corregir jerarquía de encabezados: el `<h3>` "Explorar" del Footer, y usar `<h1>` en los estados alternos de `carrito` (no autenticado) y detalle de producto (404).

**NO incluye:**
- Implementar modo oscuro real — se elimina el soporte a medias, no se completa.
- Rediseño visual de los formularios (agregar `<label>` visibles) — se resuelve con `aria-label` para no tocar el diseño existente.

## Criterios de aceptación

- [x] axe-core no reporta `button-name` ni `link-name` en home, catálogo, login, registro, carrito, detalle de producto.
- [x] Los inputs de login, registro, newsletter y `ProductForm` tienen `aria-label` (o `htmlFor`/`id` real, en el caso de `ProductForm`). `ShippingForm` no necesitó cambios — ya tenía `<label>` visibles correctamente asociados.
- [x] `globals.css` ya no cambia `--background`/`--foreground` con `prefers-color-scheme`; verificado con `matchMedia('(prefers-color-scheme: dark)')` forzado — el body queda blanco siempre.
- [x] axe-core no reporta `color-contrast` real en ninguna página escaneada (home, catálogo, login, registro, carrito, detalle de producto, 404). Los 2 nodos que siguen apareciendo ("Privacidad"/"Términos" del Footer) son un falso positivo confirmado: axe no interpreta bien el formato `lab()` que usa Tailwind v4 para los colores y lee mal el fondo. `getComputedStyle` confirma el color real (`neutral-400` sobre negro, ~8.3:1) — pasa cómodo.
- [x] axe-core no reporta `heading-order` ni `page-has-heading-one` en las páginas escaneadas.

## Hallazgo extra durante la verificación (corregido)

El escaneo original subestimó el problema: asumí que todo el texto secundario del Footer estaba bien por estar sobre `bg-black`, pero solo había verificado `neutral-400` (8.3:1, pasa). Los encabezados (`text-neutral-600`, usados en `<h2>`) y el copyright/enlaces legales (`text-neutral-700`) SÍ fallaban contra negro (2.68:1 y 2.02:1). Se corrigieron a `neutral-400` también.

## Nota operativa (no es un hallazgo de accesibilidad)

Durante la verificación, el watcher de Next.js dentro de Docker no detectó varios de los cambios de archivo (mismo tipo de problema de bind-mount en Windows que ya afectó a la spec 001) — hubo que reiniciar el contenedor del frontend más de una vez para que los cambios se reflejaran de verdad. Si en el futuro un cambio "no aparece" en `localhost:3002`, probar `docker compose restart frontend` antes de asumir que el fix está mal.

## Seguridad

No aplica — cambio puramente de accesibilidad/CSS/markup, sin tocar lógica de negocio ni datos.
