# 016 — Endurecimiento antes del lanzamiento

**Estado:** Implementada (2026-09-28). `qa/security.cjs` 48/48 y `qa/load.cjs` 7/7 contra la API local; backend con 167 tests; `npm audit --omit=dev` sin vulnerabilidades en ambos proyectos. Aprobada el 2026-09-27 ("escríbelas y las apruebo en este mismo momento").
**Área:** ambos
**Autor:** Christian (borrador: Claude)
**Fecha:** 2026-09-27

## Contexto y problema

Revisión del flujo de compra con pruebas reales contra la API local (`qa/security.cjs` y `qa/load.cjs`, 2026-09-27): 48 comprobaciones de seguridad y concurrencia, más mediciones de carga.

Lo central funciona:
- nadie puede cambiar precios ni ver pedidos ajenos;
- los permisos de admin se respetan;
- las carreras por la misma pieza dan un solo ganador.

Pero hay problemas que afectarían las compras en producción, o que conviene cerrar antes de lanzar.

| # | Hallazgo | Prueba | Gravedad |
|---|---|---|---|
| H1 | Sin `trust proxy`: detrás del proxy de Railway o Vercel el backend ve una sola IP, y **todos los clientes comparten** los límites (5 pedidos, 10 logins y 100 peticiones por minuto en total). | La petición 101 en el mismo minuto → 429. | Crítica |
| H2 | Bloqueo por cuenta: 5 contraseñas malas bloquean la cuenta 30 min **para cualquiera**, también para su dueño. Un tercero puede dejar al admin sin poder aprobar pagos. | Login legítimo → 403 tras 5 fallos ajenos. | Alta |
| H3 | Dependencias vulnerables: Next.js 16.1.1 (crítica, DoS), `@nestjs/core` y `platform-express` ≤ 11.1.17, multer, path-to-regexp y sharp 0.34.5. | `npm audit` | Alta |
| H4 | Se puede comprar un producto desactivado conociendo su id. | `POST /pedidos` → 201. | Media |
| H5 | CORS: con `ALLOWED_ORIGINS` vacío, la API acepta cualquier origen. Un origen rechazado responde 500. | Revisión de código + 500 en OPTIONS. | Alta en producción |
| H6 | El rol se lee del token: un admin degradado sigue siendo admin hasta 1 h. | `GET /pedidos` → 200. | Media |
| H7 | `Ana@x.com` y `ana@x.com` son cuentas distintas (y permiten saltarse el límite de 1 pedido abierto). | Registro → 201, 201. | Media |
| H8 | La dirección acepta textos de 50 000 caracteres. | 201. | Media |
| H9 | Las respuestas de pedidos incluyen `failed_login_attempts` y `lockout_until` del usuario. | JSON del pedido. | Baja |
| H10 | 500 donde corresponde un 4xx:<br>• id no UUID en `GET /pedidos/:id`<br>• `?gender` inválido<br>• body de más de 100 KB<br>• origen CORS rechazado<br>Borrar un producto con pedidos devuelve el error interno de Postgres (nombre de la restricción). | 500 / 404 con el mensaje de la base. | Baja-media |
| H11 | Faltan índices en `order_items.orderId`, `order_items.productId`, `payments.orderId`, `orders.userId` y `payment_events.paymentId`. | `EXPLAIN` → Seq Scan. | Media (escala) |
| H12 | El panel del admin descarga **todo** el historial: 3,7 MB con 3000 pedidos, y crece sin límite. El dashboard también. | 250 ms y 3,7 MB. | Media (escala) |
| H13 | No hay endpoint de salud para la plataforma de deploy. | Revisión. | Baja |

## Alcance

**Incluye:**

1. **`trust proxy` (H1).** Variable `TRUST_PROXY`, que se pasa a `app.set('trust proxy', …)`.
   - Por defecto: `1` en producción (un proxy delante, como en Railway) y desactivado en desarrollo.
   - Acepta un número de saltos, `true`/`false` o una lista de IPs/subredes.
2. **Límite de intentos de login por IP + correo en lugar de bloquear la cuenta (H2).**
   - 5 intentos fallidos del mismo correo desde la misma IP en 15 min → 429 "Demasiados intentos, espera N minutos". Los aciertos no cuentan y un acierto reinicia el contador.
   - Se mantiene el límite existente de 10 logins por minuto por IP.
   - Se elimina el bloqueo de la cuenta en la base: un atacante desde su IP no afecta al dueño desde la suya.
   - El contador vive en memoria del proceso. Con una instancia basta; con varias, cada una cuenta por separado (documentado).
3. **Dependencias (H3):** Next.js 16.3.6 (y `eslint-config-next` a la par), parches de Nest, multer y path-to-regexp vía `npm audit fix` sin cambios mayores, y sharp 0.35.5. Deben pasar los builds, los tests y las pruebas de `qa/`.
4. **Productos desactivados (H4):** `POST /pedidos` responde 404 "Producto no encontrado" si el producto está inactivo.
5. **CORS (H5):**
   - En producción, sin `ALLOWED_ORIGINS` el backend **no arranca**, con un mensaje claro (lo que ya pedía la spec 002).
   - Un origen no permitido recibe la respuesta sin cabeceras CORS (el navegador lo bloquea), no un 500.
6. **Rol desde la base (H6):** `JwtStrategy` busca al usuario por id (`sub`) y usa su rol **actual**. Si el usuario no existe, 401.
7. **Correo sin mayúsculas (H7):**
   - Registro y login normalizan el correo (recortado y en minúsculas).
   - Migración: pasa a minúsculas los correos existentes. Si hay duplicados que solo difieren en mayúsculas, la migración **falla** listando los correos, para revisarlos a mano (en la base local no hay).
   - No se crea un índice sobre `lower(email)`: todo se guarda en minúsculas, así que el índice único de `email` ya existente basta. Un índice por expresión, además, TypeORM no lo reconoce y lo borraría en la siguiente migración generada.
8. **Límites de campos (H8):**

   | Formulario | Campo | Regla |
   |---|---|---|
   | Dirección | `full_name` | máx. 120 caracteres |
   | Dirección | `email` | máx. 254 caracteres |
   | Dirección | `phone` | 7–20 caracteres, solo dígitos, espacios, `+`, `-` y paréntesis |
   | Dirección | `street_address` | máx. 250 caracteres |
   | Dirección | `province`, `city` | máx. 100 caracteres |
   | Dirección | `postal_code` | máx. 20 caracteres |
   | Dirección | `reference` | máx. 250 caracteres |
   | Registro | `full_name` | máx. 120 caracteres |
   | Registro | `password` | máx. 72 caracteres, el límite de bcrypt |

9. **Datos internos del usuario (H9):** `failed_login_attempts` y `lockout_until` pasan a `select: false`. Ya no se usan tras el punto 2.
10. **Errores (H10):**
    - `GET /pedidos/:id` con `ParseUUIDPipe` → 400 si el id no es un UUID.
    - `?gender` se valida contra el enum → 400.
    - El filtro global respeta el status de los errores de body-parser (413 "La petición es demasiado grande").
    - Un error de Postgres por formato inválido (`22P02`) → 400 genérico, nunca el mensaje de la base.
    - **Borrar un producto con pedidos lo desactiva** en lugar de borrarlo: desaparece de la tienda y se conserva el historial. Responde 200 `{ "deactivated": true }`; sin pedidos se borra y responde 204.
    - El controlador de productos deja de devolver `e.message` de errores internos.
11. **Índices (H11):** una migración con índices en las columnas de H11 y en `orders(created_at)`, para ordenar el panel.
12. **Panel del admin paginado (H12):**
    - `GET /pedidos?vista=pendientes` devuelve solo el trabajo abierto: `PENDING_PAYMENT`, `VERIFYING_PAYMENT`, `PAID`, `SHIPPED` y los cancelados con reembolso pendiente.
    - En cada pago manual pendiente, el backend agrega `duplicate_reference_order_ids`, calculado sobre **todos** los pedidos, para que el aviso de comprobante repetido siga funcionando.
    - El historial se pide paginado (`?page=&limit=`, ya existente) con "Cargar más".
    - `GET /pedidos/resumen` devuelve los números del dashboard (conteos por estado e ingresos) calculados en SQL.
    - `GET /pedidos` sin parámetros se mantiene por compatibilidad, pero el panel deja de usarlo.
13. **Salud (H13):** `GET /salud` (alias `/health`), sin límite por minuto.
    - Hace `SELECT 1` a la base y responde 200 `{ "status": "ok" }`.
    - Si la base no responde, 503.

**NO incluye:**

- Notificaciones al admin o al cliente (WhatsApp o correo) cuando se registra, aprueba o rechaza un pago.
- Token de sesión en cookie `httpOnly`: hoy está en `localStorage`, con la CSP y el escape de React como defensa.
- Límites de frecuencia compartidos entre varias instancias (Redis).
- Paginación de "Mis pedidos" del cliente: tiene pocos pedidos.
- Backups de la base: es configuración de la plataforma de deploy, pero **son obligatorios**, porque las fotos viven en Postgres.

## Casos borde

- **Login con el correo en mayúsculas** de una cuenta existente: entra, porque se normaliza.
- **5 fallos desde la IP A y login correcto desde la IP B:** entra.
- **5 fallos desde la IP A y login correcto desde la misma IP A** antes de 15 min: 429. Es intencional, porque no se puede distinguir al dueño del atacante en la misma IP.
- **Admin degradado con un token vigente:** 403 en la siguiente petición.
- **Admin que borra un producto vendido:** se desactiva, la ficha pública da 404, y los pedidos y reembolsos existentes siguen intactos.
- **`TRUST_PROXY` mal configurado** (más saltos de los reales): el cliente podría falsificar su IP con `X-Forwarded-For`. Por eso el valor por defecto es 1 y se documenta.

## Contrato de API (cambios)

- **`POST /autenticacion/iniciar-sesion`:** 429 `{ "message": "Demasiados intentos. Espera N minutos." }` tras 5 fallos del mismo correo e IP. Ya no responde 403 "Cuenta bloqueada".
- **`DELETE /productos/:slug`:** 204 si se borró; 200 `{ "deactivated": true, "message": "..." }` si tenía pedidos.
- **`GET /pedidos?vista=pendientes`:** trabajo abierto con `payments[].duplicate_reference_order_ids`.
- **`GET /pedidos/resumen`:**
  ```json
  { "total": n, "por_estado": { "PAID": n, ... }, "ingresos": "123.45", "reembolsos_pendientes": n }
  ```
- **`GET /salud`:** 200 `{ "status": "ok" }` o 503.
- **Errores:** 400 por UUID o enum inválido y 413 por body grande, en lugar de 500.

## Modelo de datos

- **Migración `HardeningIndexes`:**
  - índices en `order_items("orderId")`, `order_items("productId")`, `payments("orderId")`, `orders("userId")`, `orders(created_at)` y `payment_events("paymentId")`;
  - correos existentes pasados a minúsculas (se mantiene el índice único de `email`).
- **`users.failed_login_attempts` y `users.lockout_until`:** siguen existiendo, pero con `select: false` y sin uso. Se pueden borrar en otra migración.

## Seguridad

Toda la spec es de seguridad. Además:
- el límite de login no revela si el correo existe, porque aplica igual a correos inexistentes;
- `/salud` no expone versiones ni datos, solo `ok` o 503;
- `duplicate_reference_order_ids` solo lo ve el admin.

## Criterios de aceptación

- [x] Con `TRUST_PROXY=1` y `X-Forwarded-For` distintos, dos clientes no comparten el límite por minuto.
- [x] 5 fallos de login desde una IP no impiden el login correcto desde otra IP; desde la misma IP, el 6.º intento da 429.
- [x] `npm audit --omit=dev` sin vulnerabilidades críticas ni altas corregibles sin cambio mayor. Builds, tests y `qa/` en verde.
- [x] Pedir un producto inactivo → 404.
- [x] En producción sin `ALLOWED_ORIGINS` el backend no arranca.
- [x] Un origen rechazado no recibe 500 ni cabeceras CORS.
- [x] Un admin degradado recibe 403 con su token anterior.
- [x] Un correo registrado con mayúsculas y luego en minúsculas → 409. El login funciona con cualquier combinación de mayúsculas.
- [x] Una dirección con un campo de más del máximo → 400. Un teléfono con letras → 400.
- [x] El JSON de un pedido no incluye `failed_login_attempts` ni `lockout_until`.
- [x] Un id no UUID o un `gender` inválido → 400; un body de 2 MB → 413.
- [x] Borrar un producto con pedidos lo desactiva (200) sin mostrar el error de la base; sin pedidos → 204.
- [x] `EXPLAIN` de ítems y pagos por pedido y de pedidos por cliente usa los índices nuevos (con volumen).
- [x] El panel del admin carga solo el trabajo abierto, más el historial paginado. Los avisos de comprobante repetido siguen funcionando aunque el otro pedido esté en el historial.
- [x] El dashboard usa `/pedidos/resumen`.
- [x] `GET /salud` → 200; con la base caída → 503.
- [x] `qa/security.cjs` y `qa/load.cjs` pasan completos.

## Desviaciones durante la implementación

- **Correos:** no se creó el índice único sobre `lower(email)` (ver punto 7). La migración pasa los correos existentes a minúsculas y aborta si hay duplicados.
- **Desarrollo:** `docker-compose.yml` usa `TRUST_PROXY: uniquelocal, loopback`, que solo confía en `X-Forwarded-For` desde redes privadas. Así `qa/` simula clientes distintos, igual que detrás del proxy de producción.
- **Deploy:** en producción, `TRUST_PROXY` debe ser el número real de proxies (1 en Railway, que es el valor por defecto). Si la plataforma pone más de un salto, hay que subirlo o las IPs se verán mal.
- **CORS:** una petición preflight desde un origen no permitido ahora recibe la respuesta normal de la ruta (p. ej. 404 en OPTIONS) sin cabeceras CORS, en lugar de un 500.
- **Panel del admin:** además de "Requieren atención" y "Listas para envío", la sección "En curso" agrupa los pedidos sin pagar y los enviados. El historial se carga de a 20 con "Cargar más".
- **Dependencias actualizadas:**
  - backend: `@nestjs/*` 11.2.x, typeorm 0.3.31, multer, path-to-regexp y sharp 0.35.5;
  - frontend: Next 16.3.6 y `eslint-config-next` 16.3.6.

## Fuera de alcance / futuro

- Notificaciones de pago por WhatsApp o correo.
- Sesión en cookie `httpOnly` con protección CSRF.
- Redis para límites compartidos entre instancias.
- Borrar las columnas de bloqueo obsoletas.
