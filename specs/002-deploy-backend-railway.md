# 002 — Deploy del backend en Railway

**Estado:** Draft — pendiente confirmar Railway vs. Render antes de pasar a Aprobada
**Área:** backend / infraestructura
**Autor:** Christian
**Fecha:** 2026-09-22

## Contexto y problema

`buuh-backend` necesita quedar accesible públicamente para que el frontend en Vercel (spec 003) le hable. El código ya asume Railway explícitamente (`app.module.ts`: *"Railway inyecta DATABASE_URL automáticamente si la vinculas"*, y el `ssl: { rejectUnauthorized: false }` en producción es el patrón típico para conectarse a Postgres gestionado por Railway). Por eso esta spec propone Railway en vez de Render — si preferís Render de todas formas, la única sección que cambia es "Contrato de plataforma"; el resto (variables de entorno, health check, migraciones) aplica igual.

**Decisión pendiente antes de aprobar esta spec:** Railway (recomendado) vs. Render.

## Alcance

**Incluye:**
- Servicio de Railway conectado al repo de GitHub, apuntando a `buuh-backend` como root directory.
- Variables de entorno de producción configuradas en Railway (no en el repo).
- Endpoint de health check para que Railway sepa si el contenedor está sano.
- Estrategia real de migraciones (hoy `synchronize: false` en producción, pero **no existe ninguna migración** — el esquema actual solo se creó localmente con `synchronize: true` temporal durante la auditoría, algo que no se puede repetir en producción sin riesgo).

**NO incluye:**
- Dominio propio para el backend (ver spec 004 — Railway da una URL `*.up.railway.app` gratuita que alcanza para el MVP).
- Redis / colas / workers.

## Comportamiento esperado

- Como visitante del sitio, mis requests a `https://<proyecto>.up.railway.app/products` responden en producción igual que en local.
- Como developer, cada push a `main` (o a una rama configurada) dispara un deploy automático en Railway.
- Como operador, si el backend se cae, Railway lo reinicia solo (usa el health check para decidir cuándo).

## Casos borde

- Si `JWT_SECRET`, `DATABASE_URL` o `ALLOWED_ORIGINS` faltan en el entorno de Railway, el arranque debe fallar visiblemente en los logs de deploy, no arrancar "a medias".
- Si la migración inicial falla contra una base con datos ya cargados (por ejemplo, si alguien corrió `synchronize: true` manualmente antes), el deploy no debe continuar silenciosamente — debe frenar y avisar.
- Reinicios/redeploys no deben perder datos: la base de Postgres vive en un servicio aparte (Railway Postgres addon), no dentro del propio contenedor del backend.

## Contrato de API

No aplica — no cambia ningún endpoint existente, salvo el nuevo health check:

### `GET /health`

**Auth:** ninguna (Railway necesita pegarle sin token)

**Response — éxito (200):**
```json
{ "status": "ok" }
```

**Response — error (503):** si la conexión a la base de datos no responde.

## Modelo de datos

- **No se agregan entidades nuevas.** Pero esta spec requiere generar la **primera migración real** de TypeORM a partir del estado actual de las entidades (`typeorm migration:generate`), porque `synchronize: false` en producción sin ninguna migración significa que hoy no hay forma reproducible de crear el esquema en una base nueva.
- A partir de esta spec, cualquier cambio futuro a una entidad requiere su propia migración — no se vuelve a tocar `synchronize`.

## Seguridad

- `synchronize` permanece en `false` siempre en producción — no negociable (ya lo revertimos explícitamente después de usarlo temporalmente en esta sesión).
- Variables sensibles (`JWT_SECRET`, credenciales AWS, `DATABASE_URL`) se configuran en el panel de Railway, nunca se commitean ni quedan en logs.
- `ALLOWED_ORIGINS` en producción apunta solo al dominio real del frontend (Vercel prod + dominio propio una vez exista la spec 004) — nada de `*` ni de dejarlo vacío (que hoy cae en "permitir cualquier origen", ver `main.ts`).
- `NODE_ENV=production` en Railway, para que Swagger (`/docs`) quede deshabilitado automáticamente (ya implementado).
- El health check no debe filtrar información interna (stack traces, versión de dependencias) en su respuesta.

## Componentes afectados

- Nuevo: `presentation/controllers/health.controller.ts` (o similar) con el endpoint `GET /health`.
- Nuevo: carpeta de migraciones de TypeORM (`src/infrastructure/database/migrations/` o la ruta que use la config de TypeORM) con la migración inicial.
- Modificado: `app.module.ts` — agregar configuración de migraciones (`migrationsRun: true` o correrlas como paso de deploy separado, a decidir).
- Configuración externa: proyecto de Railway (no vive en el repo, pero se documenta acá qué variables necesita).

## Criterios de aceptación

- [ ] Existe `GET /health` y responde `200 {"status":"ok"}` cuando la DB está conectada, `503` cuando no.
- [ ] Existe al menos una migración de TypeORM que recrea el esquema completo desde una base vacía (probado contra una base nueva, no contra la que ya tiene datos de esta sesión).
- [ ] El servicio en Railway arranca con `synchronize: false` y el esquema queda correcto solo por la migración.
- [ ] Un push a la rama configurada dispara un deploy automático visible en el dashboard de Railway.
- [ ] `ALLOWED_ORIGINS` en el entorno de Railway NO incluye `localhost` ni queda vacío.
- [ ] `/docs` (Swagger) devuelve 404 en el entorno de producción de Railway.

## Fuera de alcance / futuro

- Autoscaling / múltiples réplicas — innecesario al tamaño actual.
- Logs centralizados (Datadog, Sentry, etc.) — se evalúa aparte si hace falta.
