# 003 — Deploy del frontend en Vercel

**Estado:** Draft
**Área:** frontend / infraestructura
**Autor:** Christian
**Fecha:** 2026-09-22

## Contexto y problema

`shop-buuh-client` es un proyecto Next.js estándar — Vercel es la plataforma natural (cero configuración especial más allá de apuntar al subdirectorio correcto del monorepo). Esta spec depende de que el backend (spec 002) ya tenga una URL pública, porque `NEXT_PUBLIC_API_URL` se inlinea en el bundle **en build time**, no se puede cambiar después sin rebuildear.

## Alcance

**Incluye:**
- Proyecto de Vercel apuntando a `shop-buuh-client/` como root directory del monorepo.
- Variables de entorno de producción (`NEXT_PUBLIC_API_URL`) configuradas en Vercel.
- Verificación de que la CSP de `next.config.ts` (agregada en la auditoría previa) no bloquea nada en el build de producción real de Vercel.

**NO incluye:**
- Dominio propio (spec 004).
- Deploys de preview por PR — Vercel los crea automáticamente sin configuración extra, pero sus URLs no van a poder llamar al backend hasta que se decida cómo manejar CORS para ellas (ver "Casos borde").

## Comportamiento esperado

- Como visitante, entro a la URL de Vercel (`https://<proyecto>.vercel.app`) y veo la tienda funcionando contra el backend real de Railway.
- Como developer, cada push a `main` dispara un deploy de producción; cada PR genera un deploy de preview con su propia URL.

## Casos borde

- **CORS en previews:** cada preview de Vercel tiene una URL distinta (`buuh-<hash>.vercel.app`). El backend valida `ALLOWED_ORIGINS` como lista fija (ver `main.ts`), así que los previews van a fallar al llamar a la API hasta que se agreguen explícitamente. Para el MVP, esto es un tradeoff aceptado: los previews sirven para ver el HTML/CSS, no el flujo completo con datos reales. Si más adelante hace falta, se resuelve con un patrón de subdominio (`*.vercel.app` del proyecto) en vez de origins exactos — pero eso se especifica aparte si se vuelve necesario.
- Si `NEXT_PUBLIC_API_URL` no está seteada en Vercel, el build no debe fallar silenciosamente sirviendo `undefined/products` — debe fallar el build o mostrar un error claro en runtime.
- Las imágenes de productos son URLs arbitrarias que carga el admin (no siempre del mismo bucket S3) — confirmar que `next.config.ts` no tiene una whitelist de `images.domains` que las bloquee (hoy el proyecto usa `<img>` plano, no `next/image`, así que no aplica, pero si se migra a `next/image` en el futuro esto hay que revisarlo).

## Contrato de API

No aplica — no se toca ningún endpoint.

## Modelo de datos

No aplica.

## Seguridad

- `NEXT_PUBLIC_API_URL` es pública por diseño (va en el bundle del cliente) — no debe usarse para meter ahí ningún secreto.
- Confirmar en Vercel que las cabeceras de `next.config.ts` (CSP, `X-Frame-Options`, etc., agregadas en la auditoría) se sirven igual en producción que en `next start` local (ya lo verificamos localmente; falta confirmarlo contra el dominio real de Vercel una vez desplegado).
- El dashboard de Vercel debe tener 2FA activado en la cuenta que lo administra (fuera del código, pero vale dejarlo como criterio de aceptación operativo).

## Componentes afectados

- Configuración externa: proyecto de Vercel (root directory `shop-buuh-client`, framework preset Next.js).
- Posible ajuste: `shop-buuh-client/next.config.ts` si Vercel requiere `output: 'standalone'` (normalmente no, Vercel lo maneja distinto a un contenedor Docker — coordinar con la spec 001 si genera conflicto).

## Criterios de aceptación

- [ ] El deploy de producción en Vercel carga el catálogo con datos reales del backend de Railway.
- [ ] Login, registro, carrito y checkout funcionan de punta a punta contra el dominio de Vercel + el backend de Railway (no contra localhost).
- [ ] La respuesta HTTP del dominio de Vercel incluye las cabeceras de seguridad (`Content-Security-Policy`, `X-Frame-Options`, etc.) verificadas en esta sesión localmente.
- [ ] Un push a `main` dispara un deploy de producción visible en el dashboard de Vercel.
- [ ] Queda documentado (en este archivo o en el README del proyecto) que los previews de PR no tienen acceso a la API por CORS, para que no sea una sorpresa.

## Fuera de alcance / futuro

- Analytics/Speed Insights de Vercel — se agrega si se necesita medir performance real.
- Edge functions / ISR — el sitio hoy es 100% client-side rendering vía `'use client'`, no hay necesidad identificada de SSR/ISR todavía.
