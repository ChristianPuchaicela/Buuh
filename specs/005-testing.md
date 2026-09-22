# 005 — Testing (backend e2e, frontend, CI)

**Estado:** Draft — pendiente decidir stack de testing del frontend antes de pasar a Aprobada
**Área:** backend / frontend / infraestructura
**Autor:** Christian
**Fecha:** 2026-09-22

## Contexto y problema

Estado real hoy, verificado en esta sesión:

- **Backend:** 52 tests unitarios (`*.spec.ts`) cubriendo casi todos los casos de uso de `application/use-cases/` y `shipping.service.ts`, con ~95% de líneas cubiertas en esa carpeta. Corren con `npm test`.
- **Backend e2e:** existe `test/app.e2e-spec.ts`, pero es el boilerplate por defecto de Nest CLI — prueba `GET /` esperando `"Hello World!"`, una ruta que **no existe** en esta app (`app.module.ts` tiene `controllers: []` a nivel raíz). Ese test falla si se corre (`npm run test:e2e`), y nadie lo nota porque no está en ningún pipeline.
- **Frontend:** cero tests. `shop-buuh-client/package.json` no tiene Jest, Vitest, ni Testing Library instalados.
- **CI:** no existe ningún pipeline (`.github/workflows/` no existe). Nada corre automáticamente en PRs — hoy dependemos de acordarnos de correr `npm test` y `npm run build` a mano (que es justo lo que hicimos manualmente durante la auditoría).

## Alcance

**Incluye:**
- Arreglar o eliminar `test/app.e2e-spec.ts` y reemplazarlo por e2e reales de los flujos críticos del backend (auth, orders).
- Elegir e instalar un stack de testing para el frontend (decisión pendiente, ver "Casos borde").
- Tests unitarios de frontend para la lógica que no es solo JSX: `store/cart.store.ts` (incluyendo el fix de aislamiento por usuario), `store/toast.store.ts`, `lib/api.ts` (el interceptor de 401).
- Pipeline de CI en GitHub Actions: lint + `tsc --noEmit` + tests en cada push/PR, para backend y frontend.

**NO incluye:**
- Tests end-to-end de UI con navegador real (Playwright/Cypress) — se evalúa como spec aparte si el equipo crece o el flujo de checkout se vuelve más complejo. Lo que se hizo manualmente con el navegador durante la auditoría demostró que es valioso, pero automatizarlo es un esfuerzo distinto al de esta spec.
- Tests de carga/performance.

## Comportamiento esperado

- Como developer, corro `npm test` en `buuh-backend` y obtengo los 52 tests unitarios existentes **más** los e2e reales, todos en verde.
- Como developer, corro `npm test` en `shop-buuh-client` y obtengo tests reales de los stores críticos.
- Como developer, abro un PR y GitHub Actions corre automáticamente lint + types + tests en ambos proyectos, bloqueando el merge si algo falla.

## Casos borde

- **Decisión pendiente — stack de frontend:** Vitest + React Testing Library (más rápido, estándar actual del ecosistema Next.js/Vite) vs. Jest + RTL (consistente con el backend, que ya usa Jest). Recomendación: Vitest, por velocidad y porque el frontend usa Next 16 + Turbopack, con el que Vitest integra mejor que Jest. Queda a confirmar antes de aprobar esta spec.
- Los e2e del backend necesitan una base de datos real (no se pueden mockear TypeORM completo de forma confiable) — deben correr contra el mismo Postgres de Docker (spec 001), en una base separada (`buuh_db_test`) para no pisar datos de desarrollo.
- Los e2e no deben depender de datos que dejamos en la base durante esta auditoría (el usuario `crisgeopro2003@gmail.com`, el producto "Chaqueta Denim Vintage" con stock 0, etc.) — cada test e2e debe crear y limpiar sus propios datos.

## Contrato de API

No aplica — esta spec no cambia comportamiento de ningún endpoint, solo lo verifica.

## Modelo de datos

No aplica.

## Seguridad

- Los e2e de auth deben cubrir explícitamente los casos que motivaron los fixes de la auditoría: bloqueo de cuenta tras 5 intentos fallidos, rate limiting en `/auth/login`, y que `/payments/upload-evidence/:orderId` rechace tanto la falta de token como el intento de subir evidencia a un pedido ajeno.
- El pipeline de CI no debe exponer secretos reales — usa un `JWT_SECRET` y credenciales de DB de prueba, nunca las de producción.

## Componentes afectados

- Backend: `test/app.e2e-spec.ts` (reemplazar), nuevos `test/*.e2e-spec.ts` por módulo (auth, orders).
- Frontend: nuevo `vitest.config.ts` (o `jest.config.ts` según la decisión), nuevos `src/store/*.test.ts`, `src/lib/api.test.ts`.
- Nuevo: `.github/workflows/ci.yml`.

## Criterios de aceptación

- [ ] `npm run test:e2e` en `buuh-backend` corre contra una base de test real y pasa, cubriendo al menos: registro, login con bloqueo tras 5 intentos, creación de orden, y el rechazo de `upload-payment-evidence` sin auth / con dueño distinto.
- [ ] `npm test` en `shop-buuh-client` corre y cubre `cart.store.ts` (incluyendo `syncOwner`), `toast.store.ts`, y `apiFetch` (incluyendo el redirect en 401).
- [ ] Existe `.github/workflows/ci.yml` que corre en cada PR: `tsc --noEmit`, `npm test`, y `npm run build`, para ambos proyectos.
- [ ] Un PR con un test roto o un error de tipos queda marcado en rojo por GitHub Actions, visible antes de mergear.

## Fuera de alcance / futuro

- E2E de UI con Playwright/Cypress cubriendo el flujo completo de compra en un navegador real.
- Reportes de cobertura publicados (Codecov o similar) — se agrega si hace falta visibilidad extra.
