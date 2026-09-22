# 001 — Dockerización de backend y frontend

**Estado:** Implementada
**Área:** backend / frontend / infraestructura
**Autor:** Christian
**Fecha:** 2026-09-22

## Contexto y problema

Hoy solo existe `buuh-backend/docker-compose.yml`, y levanta únicamente Postgres. El backend y el frontend corren con `npm run start:dev` / `npm run dev` directo en la máquina. Eso funciona para desarrollo, pero:

- No hay forma reproducible de levantar el stack completo (DB + backend + frontend) con un solo comando.
- El deploy a Railway/Vercel (specs 002 y 003) necesita saber cómo se construye una imagen de producción del backend — hoy no existe ningún `Dockerfile`.
- Durante esta sesión de auditoría tuvimos que instalar dependencias, crear `.env` a mano y pelear con procesos zombie del `--watch` de Nest para poder probar en vivo. Un `docker-compose` de desarrollo evita repetir eso.

## Alcance

**Incluye:**
- `Dockerfile` de producción para `buuh-backend` (multi-stage: build + runtime).
- `Dockerfile` de producción para `shop-buuh-client` (multi-stage, usando `output: 'standalone'` de Next.js).
- `docker-compose.yml` de **desarrollo** en la raíz del repo que levante Postgres + backend + frontend juntos, con hot-reload.
- `.dockerignore` en ambos proyectos (evitar copiar `node_modules`, `.next`, `dist`, `.env`).

**NO incluye (explícitamente fuera de esta spec):**
- Orquestación en Kubernetes o similar — no hace falta para este tamaño de proyecto.
- El `Dockerfile` de backend que se use en Railway puede terminar siendo el mismo que el de esta spec, pero la configuración de Railway en sí vive en la spec 002.
- Redis — no existe todavía (ver nota de "diferido" en `specs/README.md`).

## Comportamiento esperado

- Como desarrollador, ejecuto `docker compose up` en la raíz del repo y obtengo Postgres + backend (puerto 3000, con reload al cambiar código) + frontend (puerto 3002) sin instalar Node localmente.
- Como pipeline de CI/deploy, puedo construir `docker build -f buuh-backend/Dockerfile .` y obtener una imagen que corre con `node dist/main.js`, sin devDependencies ni código fuente TypeScript.
- Igual para el frontend, con `next start` sobre el build standalone.

## Casos borde

- La imagen de producción del backend **no** debe incluir `.env` ni credenciales — esas se inyectan como variables de entorno en runtime (Railway/docker-compose las provee).
- Si `DATABASE_URL` no está seteada al arrancar el contenedor, el backend debe fallar rápido con un log claro, no quedarse reintentando en silencio indefinidamente (ya hay `retryAttempts: 5` en `app.module.ts`; confirmar que después de agotarlos el proceso termina con código de error distinto de 0, para que el orquestador lo reinicie o marque como fallido).
- El build del frontend no debe hornear (`bake`) `NEXT_PUBLIC_API_URL` de desarrollo dentro de la imagen — debe poder pasarse en build time vía `--build-arg`, porque `NEXT_PUBLIC_*` se inlinea en el bundle del cliente en tiempo de build, no de runtime.

## Contrato de API

No aplica — esta spec no cambia ningún endpoint.

## Modelo de datos

No aplica.

## Seguridad

- El `Dockerfile` de backend corre como usuario no-root (`USER node`), no como root.
- `.dockerignore` excluye `.env`, `.env.local`, `node_modules`, `.git` — evita filtrar secretos o hinchar la imagen.
- La imagen final de backend no debe traer `@nestjs/cli` ni devDependencies (reduce superficie de ataque y tamaño).

## Componentes afectados

- Nuevo: `buuh-backend/Dockerfile`, `buuh-backend/.dockerignore`
- Nuevo: `shop-buuh-client/Dockerfile`, `shop-buuh-client/.dockerignore`
- Nuevo: `shop-buuh-client/next.config.ts` → agregar `output: 'standalone'`
- Nuevo: `docker-compose.yml` en la raíz (reemplaza en desarrollo al de `buuh-backend/`, que puede quedar o fusionarse)

## Criterios de aceptación

- [x] `docker compose up` desde la raíz levanta Postgres + backend + frontend, y `http://localhost:3002` carga el catálogo sirviendo datos reales del backend en contenedor. *(Verificado extremo a extremo: registro, login, creación de producto y `GET /products` con 200 OK, todo entre contenedores.)*
- [x] `docker build` del backend produce una imagen que arranca con `docker run` y responde `200` en `/products` sin tener Node instalado en el host.
- [x] `docker build` del frontend produce una imagen que sirve la app con `next start`/`server.js` (standalone) sin el código fuente TypeScript adentro — solo `server.js`, `node_modules` mínimo y `public/`, sin `src/`.
- [x] Ninguna imagen contiene el archivo `.env` ni credenciales reales *(verificado con `find` dentro de la imagen del backend)*.
- [x] El backend en contenedor corre como usuario no-root *(`whoami` → `node`, uid 1000; el frontend también, de yapa)*.
- [x] *(Caso borde de la spec, verificado además del checklist original)* con `NODE_ENV=production` y una DB sin SSL, el backend agota los 5 reintentos y el proceso sale con `exit code 1` — confirmado con `docker inspect`.

## Bug encontrado después de "Implementada" (corregido)

El primer `docker-compose.yml` de dev montaba `./shop-buuh-client:/app` completo como bind mount, sin excluir `.next` (el caché de build de Next.js). En Windows, cada escritura de Next.js en su propio `.next/` se detectaba como "cambió el código", disparando otro `[Fast Refresh] rebuilding`, que volvía a escribir en `.next/`, en bucle infinito — la pestaña quedaba cargando/recargando y el navegador se congelaba (confirmado en Chrome real: 234 mensajes de consola `[HMR] connected` / `[Fast Refresh] rebuilding` en menos de un minuto).

**Fix:** `buuh_frontend_next_cache:/app/.next` como volumen nombrado aparte, igual que ya se hacía con `node_modules`. *(Se intentó aplicar el mismo fix a `dist/` en el backend por simetría, pero rompió el build — `nest build` necesita poder borrar y recrear esa carpeta, y no puede hacerlo si es un punto de montaje. El backend nunca mostró el bucle, así que se revirtió esa parte sin reemplazo.)*

Verificado de nuevo en Chrome real (vía Claude in Chrome) tras el fix: sin bucle, página estable.

## Fuera de alcance / futuro

- Imagen de Redis en el compose — se agrega en cuanto exista la spec de cache (ver `specs/README.md`, ítem diferido).
- Un registro de imágenes (Docker Hub / GHCR) — mientras el deploy sea vía Railway/Vercel construyendo desde el repo directamente, no hace falta publicar imágenes propias.
