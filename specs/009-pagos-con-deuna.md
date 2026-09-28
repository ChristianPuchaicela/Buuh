# 009 — Pagos con Deuna (QR dinámico con confirmación automática)

**Estado:** Aprobada (2026-09-27) — D2 resuelta: se mantiene la transferencia como alternativa. D1 (canal) sigue abierta hasta el alta comercial; la implementación arranca con `FakeDeunaGateway`. **Fase 0 (QR estático, confirmación manual) y Fase 1 (QR dinámico con confirmación automática, proveedor simulado) implementadas** (2026-09-27). Pendiente solo el adaptador del proveedor real, que depende del alta comercial (D1).
**Área:** ambos
**Autor:** Christian (borrador: Claude)
**Fecha:** 2026-09-27

## Contexto y problema

Hoy el único método de pago es la transferencia bancaria manual: el cliente transfiere, sube una captura y un admin la valida a mano (ver spec 008, diferida). Es lento para el cliente, obliga a revisar cada pago y es vulnerable a capturas falsas ("una captura no es un comprobante, es una imagen").

Deuna (Banco Pichincha) es el método de pago inmediato más usado en Ecuador. Con un **QR dinámico** el monto viaja fijo en el QR, el cliente paga desde su app y el comercio recibe la confirmación por un canal servidor a servidor. La orden queda pagada sola, sin intervención humana ni comprobantes.

**Hallazgo de la investigación (2026-09-27):** Deuna Ecuador **no publica una API de autoservicio**. Las credenciales y la especificación técnica (endpoints, formato del webhook, firma) se entregan después de un alta comercial. Existen tres caminos (ver D1). Por eso esta spec define el **comportamiento y el contrato propio de Buuh** de forma independiente del proveedor, y deja el adaptador concreto para cuando existan credenciales.

> No confundir con **DEUNA** (docs.deuna.com), una empresa distinta de checkout para México y LatAm que no es la app de Banco Pichincha.

## Decisiones pendientes

- **D1. Canal de integración.**
  - (a) **Directo con Deuna / Banco Pichincha.** Se solicita en el formulario de "integración de negocios" de soporte.deunaapp.com y ellos contactan. Requisitos y costo no son públicos (probablemente cuenta Pichincha de negocio y RUC).
  - (b) **Pagomedios (Abitmedia).** Tiene botón Deuna con API REST y webhooks. Costo reportado: ~$149 + IVA al año. Ventaja: el mismo agregador permite sumar tarjetas después.
  - (c) **Payválida.** Tiene documentada públicamente la creación de QR Deuna (`GET /api/v4/merchants/qr/deuna`, checksum SHA-512, devuelve QR base64 + deeplink), pero no documenta públicamente la notificación de pago.
  - **Recomendación:** iniciar ya el trámite comercial con (a) y (b) en paralelo y elegir según requisitos y costo. La implementación empieza con un adaptador simulado (ver "Estrategia de implementación"), así que no bloquea el desarrollo.
- **D2. Transferencia bancaria.** ¿Se mantiene como método alternativo (con el flujo de comprobante actual, cuya mejora queda en la spec 008 diferida) o Deuna pasa a ser el único método? **Recomendación:** mantenerla como alternativa. No todos los clientes tienen Deuna.

## Fase 0 (interina): Deuna con QR estático y confirmación manual

Mientras no exista el alta comercial (D1), Christian quiere cobrar ya por Deuna con su **QR personal estático** (el cliente escanea y escribe el monto a mano) y su **link de cobro personal** (`pagar.deuna.app/...`, válido hasta el 2026-10-27). Ninguno de los dos lleva el monto ni el número de orden, y Buuh no recibe ninguna confirmación: el pago se confirma **igual que la transferencia**, con comprobante y revisión manual. La Fase 0 **no reemplaza** al resto de esta spec (QR dinámico con confirmación automática): es un puente.

### Comportamiento esperado (Fase 0)

> **Actualización 2026-09-27 (pedida por Christian):** para Deuna y transferencia **no se suben imágenes**. El cliente envía la captura del comprobante **por WhatsApp** y en la app registra solo el **número de comprobante** (obligatorio). El endpoint `subir-comprobante` deja de aceptar archivos y S3 se elimina del backend. Se quita el formulario de comprobante duplicado del detalle de la orden, que enlaza a `/pedidos/[id]/pagar`. Tiene prioridad sobre las menciones a "subir el comprobante" de abajo.

- Como **cliente** con una orden `PENDING_PAYMENT` o `WAITING_PROOF`, en `/orders/[id]/pay` elijo el método: **Deuna** (preseleccionado) o **Transferencia bancaria**.
- Con **Deuna** veo:
  - El QR de Deuna y el nombre del titular.
  - El **monto exacto a ingresar**, con botón "Copiar monto".
  - El número de orden.
  - Un botón **"Abrir Deuna"** que usa el link de cobro, pensado para pagar desde el mismo celular (no se puede escanear un QR de la propia pantalla).
  - Los pasos: escanear o abrir el link, ingresar exactamente ese monto, pagar y subir la captura.
- Con **Transferencia** veo los datos bancarios de siempre.
- En ambos casos subo el comprobante con el mismo formulario de hoy (mismo endpoint).
- Después de la fecha de vencimiento del link, el botón "Abrir Deuna" deja de mostrarse y queda solo el QR (que no vence).
- Si la orden ya no está pendiente de pago (pagada, cancelada, en verificación), la página lo dice y no muestra el formulario.
- El detalle de la orden (`/orders/[id]`) ofrece un enlace visible a "Pagar con Deuna o transferencia".

### Casos borde (Fase 0)

- **El cliente ingresa un monto distinto:** no se puede impedir con un QR estático. El admin debe comparar el monto recibido en su app Deuna con el total de la orden antes de aprobar. El texto remarca "ingresa exactamente $X".
- **Link vencido:** se oculta por fecha (configurable) y queda el QR. Renovar el link = cambiar un valor de configuración.
- **Orden inexistente o ajena:** el backend responde 404/403 (anti-IDOR existente) y la página muestra "Orden no encontrada".

### Seguridad (Fase 0)

- El QR y el link son de una **cuenta personal** y muestran el nombre del titular. Son datos pensados para compartirse con quien paga, pero quedan en el bundle público; es aceptable como puente y desaparece con la integración comercial.
- Datos de pago (QR, link, vencimiento, datos bancarios) en **un solo módulo de configuración** del frontend (`lib/payment-config.ts`). De paso se elimina la duplicación de datos bancarios que señaló la spec 008 (la mudanza al backend sigue pendiente en 008).
- No hay endpoints nuevos: la subida de comprobante sigue usando `POST /payments/upload-evidence/:orderId` con su verificación de dueño y de firma de imagen.
- Limitación conocida: el backend registra el pago como `BANK_TRANSFER` (no existe todavía `DEUNA` en `PaymentMethod`; llega en la fase siguiente con la migración). El admin distingue por el comprobante y por su app Deuna.

### Componentes afectados (Fase 0)

- Frontend:
  - `lib/payment-config.ts` (nuevo) y `public/pagos/deuna-qr.png` (extraído del PDF que entregó Christian).
  - `app/(shop)/orders/[id]/pay/page.tsx` (selector de método, carga de la orden para mostrar el monto).
  - `app/(shop)/orders/[id]/page.tsx` y `app/admin/settings/page.tsx` (leen los datos bancarios de la configuración).
- Backend: sin cambios.

### Criterios de aceptación (Fase 0)

Verificados el 2026-09-27 en el stack de Docker local con una cuenta de prueba. La orden y la respuesta de subida se simularon en el navegador (la base local no tiene órdenes ni tarifas de envío); no se modificó la base de datos.

- [x] En `/orders/[id]/pay` de una orden pendiente, Deuna está preseleccionado y muestra QR, titular, monto exacto con "Copiar monto" y número de orden.
- [x] Antes del vencimiento se muestra "Abrir Deuna" (enlace al link de cobro, en otra pestaña); después del vencimiento no. *(Vencimiento simulado adelantando la fecha del navegador al 2026-10-28.)*
- [x] Elegir "Transferencia bancaria" muestra banco, tipo, número de cuenta, titular y cédula `1725447294`.
- [x] El selector de método funciona con teclado (radio group: Tab + flechas).
- [x] Una orden que no está pendiente muestra un aviso y no muestra el formulario de comprobante.
- [x] El formulario de comprobante sigue enviando a `POST /payments/upload-evidence/:orderId`. *(Con archivo y `transaction_code`.)*
- [x] `grep` de números de cuenta y cédula en `src/` solo encuentra `lib/payment-config.ts`.
- [x] El detalle de la orden pendiente enlaza a la página de pago.

Notas de la verificación:
- "Copiar monto" usa `navigator.clipboard`. Si el navegador no da permiso, avisa "Copia el monto manualmente: $X" (probado; en el panel de pruebas sin foco el portapapeles no está disponible).
- El dev server del contenedor devolvió 404 en `/orders/[id]/pay` hasta que se borró la caché de Turbopack (`/app/.next/dev` y `/app/.next/cache` en el volumen `buuh_frontend_next_cache`). La build de producción no tuvo el problema.

## Alcance

**Incluye:**
- Nuevo método de pago `DEUNA` en la pantalla de pago de una orden `PENDING_PAYMENT`.
- Backend: generar el cobro Deuna con el monto calculado en servidor, guardar el `Payment` en estado pendiente y devolver QR + deeplink + expiración.
- Confirmación automática por **webhook** firmado del proveedor → la orden pasa de `PENDING_PAYMENT` a `PAID`.
- Consulta de estado para el frontend (polling) y conciliación contra el proveedor si el webhook no llega.
- Expiración del cobro y posibilidad de generar uno nuevo.
- Panel admin: muestra método, estado del pago y referencia Deuna; las órdenes pagadas con Deuna no piden verificación manual.
- Puerto `PaymentGateway` en el backend con dos adaptadores: `FakeDeunaGateway` (solo desarrollo y tests) y el real (cuando exista D1).
- Migraciones de TypeORM. Hoy `synchronize: false` y no existe carpeta de migraciones, así que se crea la infraestructura de migraciones como parte de esta spec.

**NO incluye (explícitamente fuera de esta spec):**
- Almacenamiento de comprobantes y verificación manual (spec 008, diferida).
- Tarjetas de crédito, pagos diferidos o recurrentes.
- Reembolsos o reversos desde la app (se hacen desde el portal del proveedor).
- Facturación electrónica SRI.
- Cancelación automática de órdenes impagas y liberación de stock por tiempo (se anota como futuro; hoy tampoco existe).

## Comportamiento esperado

- Como **cliente**, al confirmar la compra llego a "Pagar orden #XXXX" y elijo **Pagar con Deuna**.
- En **escritorio** veo un QR con el monto exacto, el nombre de Buuh, un contador de expiración y el texto "Escanea con tu app Deuna".
- En **móvil** veo un botón principal **"Abrir Deuna"** (deeplink) y el QR debajo como alternativa.
- Tras pagar en la app, en pocos segundos la pantalla cambia sola a "¡Pago confirmado!" y me lleva al detalle de la orden, que queda en **Pagado**.
- Si cierro la página y vuelvo, la orden muestra el estado real. Si el cobro sigue vigente veo el mismo QR; si expiró puedo generar uno nuevo.
- Si el QR expira sin pago, veo "El código expiró" y un botón **Generar nuevo código**.
- Como **admin**, veo la orden directamente en "Listas para envío" con la etiqueta "Deuna · confirmado automáticamente" y la referencia de la transacción.

## Casos borde

- **Webhook duplicado o reintentado:** se procesa una sola vez (idempotencia por referencia del proveedor). Los reintentos responden 200 sin efectos.
- **Webhook con monto distinto al total de la orden o moneda ≠ USD:** no se marca como pagada; se registra el evento como anomalía para revisión del admin y se responde 200 (para que el proveedor no reintente indefinidamente).
- **Webhook de una referencia desconocida:** se loguea y se responde 200 sin efectos.
- **Pago confirmado después de que el cobro "expiró" en Buuh:** si el proveedor confirma el pago, el dinero se cobró; la orden se marca `PAID` igualmente si sigue en `PENDING_PAYMENT`. Si la orden fue cancelada entre tanto, se registra como anomalía ("pago recibido sobre orden cancelada") para reembolso manual.
- **Dos cobros para la misma orden** (dos pestañas): si ya hay un cobro Deuna vigente se devuelve ese mismo. Si el cliente pagó uno viejo y uno nuevo, el segundo pago se registra como anomalía para reembolso.
- **El webhook no llega** (caída del proveedor o de la red): el endpoint de estado consulta al proveedor si el cobro lleva más de 60 s pendiente, con un máximo de una consulta cada 15 s por pago.
- **Proveedor caído al crear el cobro:** error claro "Deuna no está disponible en este momento, intenta en unos minutos" y, si D2 = mantener, la opción de pagar por transferencia.
- **Orden que no está en `PENDING_PAYMENT`** (ya pagada o cancelada): no se puede generar un cobro (409).
- **Usuario que no es dueño de la orden:** 403 (anti-IDOR, igual que el fix de `upload-payment-evidence`).
- **Firma del webhook inválida o ausente:** 401, sin efectos, con log de seguridad.

## Contrato de API

### `POST /payments/deuna/:orderId`

**Auth:** `JwtAuthGuard` (y el usuario debe ser el dueño de la orden)

**Request:** sin body. El monto **siempre** sale de `order.total_amount` en la base de datos, nunca del cliente.

**Response — 201 (o 200 si se reutiliza un cobro vigente):**
```json
{
  "payment_id": "uuid",
  "status": "PENDING",
  "amount": "45.50",
  "currency": "USD",
  "qr": "data:image/png;base64,... | o texto del QR para renderizar en cliente",
  "deeplink": "https://... (abre la app Deuna)",
  "expires_at": "2026-09-27T15:30:00Z"
}
```

| Código | Cuándo |
|---|---|
| 401 | Sin sesión |
| 403 | La orden no es del usuario |
| 404 | Orden inexistente |
| 409 | La orden no está en `PENDING_PAYMENT` |
| 502 | El proveedor falló o no respondió (timeout 10 s) |

### `GET /payments/:paymentId/status`

**Auth:** `JwtAuthGuard` (dueño de la orden o admin)

**Response — 200:**
```json
{ "payment_id": "uuid", "status": "PENDING | APPROVED | EXPIRED | FAILED", "order_status": "PENDING_PAYMENT | PAID", "expires_at": "..." }
```

| Código | Cuándo |
|---|---|
| 401 / 403 / 404 | Igual que arriba |

### `POST /payments/deuna/webhook`

**Auth:** ninguna de usuario. **Firma del proveedor obligatoria** (HMAC o checksum según el contrato que entregue D1) + allowlist de IPs si el proveedor las publica.

**Request:** formato del proveedor (a definir con D1). El adaptador lo traduce a un evento interno `{ provider_reference, status, amount, currency, paid_at }`.

| Código | Cuándo |
|---|---|
| 200 | Evento aceptado: procesado, duplicado, desconocido o anomalía registrada |
| 401 | Firma inválida o ausente |
| 400 | Payload que no se puede interpretar |

### `GET /orders/:id` y `GET /orders` (cambio menor)

Cada pago incluye `method`, `status`, `provider_reference`, `amount` y `created_at`. No se exponen payloads crudos del proveedor al cliente.

## Modelo de datos

- **`PaymentMethod`:** se agrega `DEUNA`.
- **Entidad `Payment`, columnas nuevas:**
  - `status` enum `PENDING | APPROVED | EXPIRED | FAILED` (default `PENDING`; los pagos por transferencia existentes se migran a `APPROVED` si la orden está `PAID`/`SHIPPED`/`COMPLETED`, y a `PENDING` si no).
  - `provider` varchar nullable (`deuna-direct` / `pagomedios` / `payvalida` / `fake`).
  - `expires_at` timestamptz nullable.
  - `paid_at` timestamptz nullable.
  - `qr_payload` text nullable (para re-mostrar el mismo QR vigente).
- **Índice único parcial** en `(provider, external_reference)` donde `external_reference` no es null: garantiza idempotencia del webhook a nivel de base de datos.
- **Entidad nueva `PaymentEvent`** (auditoría del webhook): `id`, `payment_id` nullable, `provider`, `provider_reference`, `type` (`CONFIRMED`, `DUPLICATE`, `UNKNOWN_REFERENCE`, `AMOUNT_MISMATCH`, `PAID_ON_CANCELLED_ORDER`, `INVALID_SIGNATURE`), `payload_sanitized` jsonb, `received_at`.
- **Migración requerida.** Se crea la infraestructura de migraciones de TypeORM (hoy no existe) y la primera migración con estos cambios.

## Seguridad

- **Quién ejecuta cada acción:**
  - Crear cobro y consultar estado: solo el dueño de la orden (verificado en el caso de uso, no solo con el guard). Consultar estado también lo puede hacer un admin.
  - Webhook: solo el proveedor, verificado por firma. Sin firma válida no se toca nada.
- **Nunca se confía en el frontend:** la pantalla "Pago confirmado" solo aparece cuando el backend dice `APPROVED`. No existe ningún endpoint que el cliente pueda llamar para marcar una orden como pagada.
- **Monto:** calculado en servidor y verificado otra vez contra el webhook (monto y moneda).
- **Concurrencia:** la transición `PENDING_PAYMENT → PAID` se hace en transacción con bloqueo de la fila de la orden, más el índice único para idempotencia.
- **Secretos** (API key, secreto de firma, merchant id): solo en variables de entorno del backend, nunca en el frontend ni en logs. `FakeDeunaGateway` solo se activa si `NODE_ENV !== 'production'` y el backend se niega a arrancar en producción con `PAYMENT_PROVIDER=fake`.
- **Auditoría:** cada evento de webhook se guarda en `PaymentEvent` con el payload **sanitizado** (sin datos personales del pagador más allá de lo necesario, sin tokens). Se loguean creación de cobro, confirmación y anomalías con `orderId` y `paymentId`.
- **Abuso:**
  - Crear cobro: throttle por usuario (máximo 5 por minuto). Además, si hay un cobro vigente se reutiliza, así que no se crean cobros en cadena.
  - Webhook: endpoint público con throttle por IP y respuesta rápida (procesamiento dentro de la transacción, sin llamadas externas).
- **CSP del frontend:** el QR se muestra como `data:` (ya permitido en `img-src`) o se genera en cliente. El deeplink es navegación, no `connect-src`. Si el proveedor exige cargar un script propio en el navegador, se revisa la CSP en esta spec antes de implementar.

## Componentes afectados

- **Backend:**
  - `domain/enums/app-enums.ts` y entidades `payment.entity.ts` + nueva `payment-event.entity.ts`.
  - Migraciones.
  - Nuevo puerto `application/ports/payment-gateway.port.ts`.
  - Adaptadores `infrastructure/payment-gateways/fake-deuna.gateway.ts` y `<proveedor>.gateway.ts`.
  - Casos de uso `create-deuna-payment`, `get-payment-status`, `handle-deuna-webhook`.
  - `presentation/controllers/payment.controller.ts`, `update-order-status.use-case.ts` (las órdenes Deuna no pasan por `VERIFYING_PAYMENT`).
  - Configuración (`PAYMENT_PROVIDER`, credenciales).
- **Frontend:**
  - `app/orders/[id]/pay/page.tsx`: selector de método, vista QR/deeplink, contador y polling.
  - `components/DeunaPayment.tsx` (nuevo).
  - `app/orders/[id]/page.tsx`, `app/profile/orders/page.tsx`, `app/admin/orders/page.tsx` (etiquetas de método y estado).
  - Mapa de estados centralizado.

## Estrategia de implementación

1. Migraciones, modelo, puerto y `FakeDeunaGateway`. El adaptador falso devuelve un QR de prueba y expone, solo en desarrollo, `POST /payments/dev/simulate-webhook/:paymentId` para simular el pago.
2. Frontend completo contra el adaptador falso.
3. Tests de los casos de uso (idempotencia, monto distinto, orden cancelada, firma inválida, IDOR).
4. Cuando existan credenciales (D1): adaptador real, prueba en el sandbox del proveedor y actualización de esta spec con el formato real del webhook **antes** de escribir el adaptador.

## Ajustes de diseño antes de implementar la Fase 1 (2026-09-27)

Detalles que el borrador dejaba abiertos o que la Fase 0 cambió. Tienen prioridad sobre las secciones anteriores donde se contradigan.

1. **Proveedor desactivado por defecto.** Sin `PAYMENT_PROVIDER`, el cobro dinámico está **desactivado**: los endpoints de cobro responden 503 y el frontend muestra la Fase 0 (QR estático). `PAYMENT_PROVIDER=fake` activa el simulado (solo fuera de producción; en producción el backend se niega a arrancar). Así producción sigue funcionando con la Fase 0 hasta tener credenciales.
2. **Nuevo endpoint público `GET /payments/methods`** → `{ "deuna_dynamic": boolean, "provider": "fake" | null }`. El frontend decide entre el flujo dinámico y el estático sin intentar crear un cobro.
3. **Flujo dinámico con respaldo estático.** Con cobro dinámico disponible, la opción Deuna muestra el QR dinámico con confirmación automática y, debajo, "¿Problemas? Paga con el QR de Buuh y sube el comprobante" (Fase 0). Si crear el cobro falla (502/503), se pasa directo a la Fase 0.
4. **QR como imagen.** El adaptador devuelve `qr_image` como URL `data:` o `https:` (Payválida entrega base64; el simulado, un SVG de prueba). La CSP actual (`img-src 'self' data: https:`) ya lo permite. El frontend no genera QR.
5. **Columna extra `deeplink`** (text, nullable) en `payments`, para re-mostrar el mismo cobro vigente. `qr_payload` y `deeplink` se marcan `select: false`: no viajan en `GET /orders` (evita inflar las respuestas con imágenes).
6. **Tipos de `PaymentEvent` adicionales:** `NOT_APPROVED` (el proveedor notificó un pago fallido o expirado) y `ORDER_ALREADY_PAID` (pago confirmado sobre una orden ya pagada por otro medio; requiere reembolso manual).
7. **Simulación en desarrollo:** `POST /payments/dev/simulate-webhook/:paymentId` (body opcional `{ "status": "APPROVED" | "FAILED", "amount": number }`) solo existe con `PAYMENT_PROVIDER=fake` y fuera de producción (404 en otro caso). Requiere sesión del dueño de la orden o de un admin. Construye un webhook firmado y lo pasa por el **mismo** caso de uso que el webhook real.
8. **Estado de pagos manuales:** `AdminVerifyPaymentUseCase` pasa a marcar `payment.status` `APPROVED`/`FAILED`, para que el estado del pago sea coherente en todos los métodos.
9. **Auditoría:** el `AuditInterceptor` guarda el body de los POST. Para el webhook se reemplaza por `"[webhook omitido]"`: el payload del proveedor puede traer datos del pagador y ya queda sanitizado en `PaymentEvent`.
10. **Migraciones:** se agregan TypeORM migrations con `migrationsRun: true`. La primera es una **línea base** del esquema actual que no hace nada si las tablas ya existen (bases creadas con `synchronize`), así sirve tanto para la base local como para una nueva (Railway). La segunda agrega lo de esta spec.
11. **Rutas:** siguen el patrón de alias en español del resto del API (`pagos/...` + `payments/...`).

## Criterios de aceptación

Verificados el 2026-09-27 con `PAYMENT_PROVIDER=fake`:
- **Tests unitarios:** 5 suites nuevas (gateway simulado, fábrica, webhook, crear cobro, estado). Total del backend: 89 tests, todos pasan.
- **Prueba de API de punta a punta:** contra la base local real.
- **Navegador:** con 3 órdenes de prueba insertadas por SQL (la base local no tiene tarifas de envío para crear órdenes por la API) y borradas al terminar.

- [x] Un cliente con una orden `PENDING_PAYMENT` puede generar un cobro Deuna y ve QR, deeplink (en móvil) y contador de expiración. *(El simulado no tiene deeplink: el botón se oculta cuando es null.)*
- [x] Generar el cobro dos veces con uno vigente devuelve el mismo `payment_id`. *(Probado también por el doble montaje de React en dev: 2 llamadas → 1 pago.)*
- [x] Otro usuario recibe 403 al generar un cobro o consultar el estado de una orden ajena. *(Tests unitarios; sin sesión → 401 en la prueba de API.)*
- [x] Un webhook con firma válida y monto correcto deja la orden en `PAID` y el pago en `APPROVED` con `paid_at`.
- [x] El mismo webhook enviado dos veces produce un solo cambio de estado y un evento `DUPLICATE`.
- [x] Un webhook con firma inválida responde 401 y no modifica nada.
- [x] Un webhook con monto distinto no marca la orden como pagada y registra `AMOUNT_MISMATCH`.
- [x] Un pago confirmado sobre una orden `CANCELLED` registra `PAID_ON_CANCELLED_ORDER` sin cambiar la orden. *(Test unitario.)*
- [x] El frontend pasa a "Pago confirmado" solo cuando `GET /payments/:id/status` devuelve `APPROVED`.
- [x] Un cobro expirado muestra "Generar nuevo código" y el nuevo cobro funciona. *(Vencimiento forzado en la base.)*
- [x] El backend no arranca en producción con `PAYMENT_PROVIDER=fake`. *(Test de la fábrica: lanza error al crear el módulo.)*
- [x] El admin ve las órdenes Deuna pagadas en "Listas para envío", con método y referencia, sin paso de verificación manual. *(Etiqueta "Deuna · automático" en la tarjeta y nota con la referencia en el modal.)*

Además:
- Sin `PAYMENT_PROVIDER`, `GET /pagos/metodos` → `deuna_dynamic: false` y la página de pago muestra la Fase 0 sin intentar crear cobros.
- El enlace de respaldo ("Paga con el QR de Buuh...") cambia al flujo manual.
- `GET /pedidos/:id` no expone `qr_payload` ni `deeplink`.
- La auditoría guarda `[webhook omitido]` en lugar del body del webhook, y `payment_events` guarda solo los campos conocidos: un `payer_name` agregado a propósito en la prueba no se guardó.

### Migraciones (nuevo en el proyecto)

- `npm run migration:generate --name=X`, `npm run migration:run`, `npm run migration:revert` (ver `src/infrastructure/database/data-source.ts`).
- `migrationsRun: true`: se aplican solas al arrancar.
- Verificado:
  - Línea base en una base vacía: crea las 9 tablas.
  - Línea base en la base existente: no hace nada y queda registrada.
  - `DeunaPayments`: up, down y up otra vez.

### Hallazgo durante la prueba real

`findOne` con `order` y un `select` explícito sin `created_at` fallaba en Postgres ("distinctAlias...") y los tests con mocks no lo detectaban; se corrigió agregando `created_at` al `select`. Es un buen argumento para los tests e2e con base real de la spec 005.

## Fuera de alcance / futuro

- Cancelación automática de órdenes impagas y liberación de stock tras N horas.
- Tarjetas (Pagomedios, PayPhone o Kushki) reutilizando el puerto `PaymentGateway`.
- Reembolsos desde el panel admin.
- Facturación electrónica SRI al confirmar el pago.

## Actualización 2026-09-27 (Christian): el QR estático es el método definitivo

El QR estático de Deuna (`public/pagos/deuna-qr.png`) no cambia y es el método de pago con Deuna en producción, con confirmación manual del admin. Solo vence el link de cobro "Abrir Deuna" (2026-10-27); el QR sigue funcionando después.

El adaptador del proveedor real para el cobro dinámico (Fase 1, D1) queda **sin prioridad**. El puerto `PaymentGateway` y el proveedor simulado se mantienen para cuando haga falta.
