# 008 — Verificación de pagos: datos bancarios únicos y comprobante visible para el admin

**Estado:** Reemplazada (2026-09-27) — Christian decidió que los comprobantes de Deuna y transferencia **se envían por WhatsApp** y la app solo registra el número de comprobante: ya no se suben ni se guardan imágenes de comprobantes, así que no hace falta almacenamiento (S3 se elimina) ni ver la imagen en el panel. Lo aplicable de esta spec ya se resolvió en otras: datos bancarios en una sola fuente y la cédula correcta (009, Fase 0); la referencia visible para el admin está en el modal de órdenes. Queda como registro del análisis.
**Área:** ambos
**Autor:** Christian (borrador: Claude)
**Fecha:** 2026-09-27

## Contexto y problema

La auditoría de frontend del 2026-09-27 encontró que el flujo de pago por transferencia tiene fallas que afectan dinero real:

1. **Datos bancarios duplicados e inconsistentes.** Están hardcodeados en tres archivos del frontend y la cédula del titular no coincide: `orders/[id]/page.tsx` muestra `1726890123-7` y `orders/[id]/pay/page.tsx` muestra `1725447294`. `admin/settings/page.tsx` repite banco/cuenta/tipo. Un cliente puede transferir con datos contradictorios, y cambiar de cuenta obliga a redeployar el frontend.
2. **El admin aprueba pagos a ciegas.** El comprobante se sube a un bucket S3 privado (`PaymentEvidence.s3_key`), pero no existe ninguna forma de verlo: el backend no genera URL de lectura y el modal de `admin/orders` no muestra ni la imagen ni el código de transacción.
3. **El admin se salta el caso de uso de verificación.** El botón "Aprobar pago" llama a `PATCH /orders/:id/status` con `PAID`, no a `PATCH /payments/verify/:paymentId`. La evidencia nunca queda marcada como revisada y no hay opción de rechazar un comprobante.
4. **`AdminVerifyPaymentUseCase` no valida el estado.** Se puede aprobar o rechazar cualquier pago en cualquier momento. Rechazar dos veces restaura el stock dos veces (inventario inflado). Además, al rechazar, la orden vuelve a `WAITING_PROOF` (sigue viva y el cliente puede re-subir) pero el stock ya fue devuelto, así que la misma pieza se puede vender dos veces. `verified_by_admin_id` nunca se llena.
5. **La página de pago anuncia PDF, pero el backend solo acepta imágenes** (`FileTypeValidator` + firma binaria). Quien sube un PDF recibe un error genérico.
6. **Título invisible en el modal del admin.** El número de orden usa `text-black` sobre `bg-neutral-900`. Es un fix trivial de una línea (no requiere spec) y se aplica aparte.

## Decisiones pendientes

- **D1. Fuente de los datos bancarios.**
  - (a) Variables de entorno del backend, expuestas en un endpoint público `GET /payments/bank-info`. Se cambian sin redeployar el frontend y quedan en un solo lugar. **Recomendada.**
  - (b) Variables `NEXT_PUBLIC_BANK_*` del frontend. Es más simple, pero exige redeploy y los datos siguen en el bundle.
- **D2. Cédula correcta:** ✅ resuelta — es `1725447294` (confirmado por Christian el 2026-09-27). El valor erróneo `1726890123-7` de `orders/[id]/page.tsx` se corrigió como fix trivial fuera de esta spec.
- **D3. ¿Se muestra la cédula al cliente?** Es un dato personal del titular. Muchos bancos ecuatorianos la piden para transferencias interbancarias. Se propone mostrarla solo en la pantalla de pago de una orden `PENDING_PAYMENT`/`WAITING_PROOF` del propio usuario (endpoint autenticado), no en páginas públicas.

## Alcance

**Incluye:**
- Fuente única de datos bancarios (según D1), consumida por un solo componente `BankTransferInfo` en el frontend.
- Endpoint admin que devuelve una URL firmada temporal para ver el comprobante.
- Modal de admin: muestra comprobante (imagen), código de transacción, monto declarado y fecha de subida, con botones **Aprobar** y **Rechazar** (con nota opcional) que usan `PATCH /payments/verify/:paymentId`.
- `AdminVerifyPaymentUseCase`: solo opera sobre órdenes en `VERIFYING_PAYMENT`, es idempotente, registra `verified_by_admin_id` y **no** restaura stock al rechazar (la orden sigue viva esperando un nuevo comprobante; el stock se restaura solo si la orden se cancela).
- Un solo flujo de subida de comprobante: se elimina el formulario duplicado de `orders/[id]/page.tsx` y ese detalle enlaza a `/orders/[id]/pay`. Se aceptan solo imágenes (JPG, PNG, WEBP, GIF) y se valida tipo y tamaño (5 MB) en el cliente antes de subir.
- `admin/settings`: la sección bancaria lee de la misma fuente (solo lectura).

**NO incluye (explícitamente fuera de esta spec):**
- Aceptar PDF como comprobante (requiere validación de firma PDF en backend; futuro).
- Notificaciones por email al aprobar/rechazar.
- Editar los datos bancarios desde el panel admin.
- Pasarela de pago con tarjeta.

## Comportamiento esperado

- Como **cliente** con una orden pendiente, cuando abro "Pagar", veo exactamente los mismos datos bancarios en cualquier pantalla donde aparezcan, y el monto de mi orden.
- Como **cliente**, si intento subir un PDF o una imagen de más de 5 MB, el formulario me lo dice antes de enviar, sin ir al servidor.
- Como **admin**, cuando abro una orden en "Por revisar", veo la imagen del comprobante (ampliable), el código de transacción y el monto, y puedo **Aprobar** o **Rechazar con nota**.
- Como **admin**, al aprobar, la orden pasa a `PAID` y queda registrado quién aprobó.
- Como **admin**, al rechazar, la orden vuelve a `WAITING_PROOF`, el stock sigue reservado y el cliente puede subir un nuevo comprobante desde "Mis órdenes".
- Como **admin**, no hay un botón que ponga `PAID` sin pasar por la verificación del comprobante.

## Casos borde

- **Orden sin comprobante** (`WAITING_PROOF`/`PENDING_PAYMENT`): el modal no muestra acciones de verificación, solo "Esperando comprobante".
- **Varios comprobantes** (el cliente re-subió tras un rechazo): se muestra el más reciente para decidir y el historial de los anteriores con su nota.
- **La URL firmada expiró** (admin dejó el modal abierto): al fallar la carga de la imagen se pide una URL nueva una vez; si vuelve a fallar se muestra "No se pudo cargar el comprobante" y un botón de reintentar.
- **Doble clic / dos admins a la vez:** el segundo `verify` sobre una orden que ya no está en `VERIFYING_PAYMENT` responde 409 y la UI refresca la orden.
- **Objeto S3 inexistente o S3 caído:** el endpoint de URL responde 502 y el modal permite reintentar; aprobar sigue deshabilitado mientras no se haya visto el comprobante.
- **Endpoint de datos bancarios caído:** la pantalla de pago muestra un error explícito ("No pudimos cargar los datos bancarios, intenta de nuevo"), nunca datos vacíos o de respaldo hardcodeados.

## Contrato de API

### `GET /payments/bank-info` (solo si D1 = a)

**Auth:** `JwtAuthGuard` (ver D3)

**Response — 200:**
```json
{ "bank": "Pichincha", "account_type": "Ahorros", "account_number": "2211983076", "holder": "…", "holder_id": "…" }
```

| Código | Cuándo |
|---|---|
| 401 | Sin sesión |
| 503 | Variables de entorno no configuradas (fallo de configuración, se loguea) |

### `GET /payments/:paymentId/evidence-url`

**Auth:** `JwtAuthGuard` + `RolesGuard(ADMIN)`

**Response — 200:**
```json
{ "url": "https://<bucket>.s3.<region>.amazonaws.com/<key>?X-Amz-...", "expires_in": 300 }
```

| Código | Cuándo |
|---|---|
| 401 / 403 | Sin sesión / no admin |
| 404 | Pago o evidencia inexistente |
| 502 | Error de S3 al firmar |

### `PATCH /payments/verify/:paymentId` (existente, se endurece)

**Auth:** `JwtAuthGuard` + `RolesGuard(ADMIN)` (sin cambio)

**Request:** `{ "is_approved": true, "admin_note": "opcional, máx 500" }`, validado con un DTO (hoy son `@Body` sueltos sin validación).

| Código | Cuándo |
|---|---|
| 400 | Body inválido |
| 404 | Pago inexistente |
| 409 | La orden no está en `VERIFYING_PAYMENT` (ya verificada, cancelada, etc.) |

### `GET /orders` y `GET /orders/:id`

Ya incluyen `payments` y `payments.evidence`. La respuesta **no** debe exponer `s3_key`/`s3_bucket` al cliente dueño de la orden (hoy sí lo hace). Se expone `payments[].id`, `external_reference`, `amount`, `created_at`, `evidence.uploaded_at` y `evidence.user_note`.

## Modelo de datos

No aplica (sin columnas nuevas). `PaymentEvidence.verified_by_admin_id` ya existe y pasa a llenarse.

## Seguridad

- **URL de evidencia:** solo `ADMIN`. Es una URL firmada GET de corta duración (5 min) que nunca se persiste. El bucket sigue privado.
- **Verificación:** solo `ADMIN` (guard existente). La transición se valida dentro de la transacción con bloqueo de la fila de la orden, para evitar dobles verificaciones concurrentes.
- **Auditoría:** se loguea `paymentId`, `orderId`, `adminId`, decisión y fecha. No se loguean la URL firmada ni los datos bancarios.
- **Datos bancarios:** salen del bundle público del frontend. La cédula solo se entrega a usuarios autenticados (D3).
- **IDOR:** `GET /orders/:id` debe seguir verificando que el usuario sea el dueño o admin (confirmar en implementación; no se cambia).
- **Rate limiting:** los dos endpoints nuevos son autenticados; se aplica el throttler global existente.

## Componentes afectados

- Backend: `presentation/controllers/payment.controller.ts`, `application/use-cases/admin-verify-payment.use-case.ts`, nuevo `application/use-cases/get-payment-evidence-url.use-case.ts`, `application/dtos/verify-payment.dto.ts` (nuevo), `infrastructure/services/s3.service.ts` (+ `getSignedReadUrl`, dependencia `@aws-sdk/s3-request-presigner`), serialización de órdenes.
- Frontend: `components/BankTransferInfo.tsx` (nuevo), `app/orders/[id]/page.tsx`, `app/orders/[id]/pay/page.tsx`, `app/admin/orders/page.tsx`, `app/admin/settings/page.tsx`.

## Criterios de aceptación

- [ ] No queda ningún número de cuenta ni cédula hardcodeado en `shop-buuh-client/src` (grep vacío).
- [ ] Todas las pantallas que muestran datos bancarios renderizan los mismos valores, desde una sola fuente.
- [ ] `GET /payments/:id/evidence-url` devuelve 403 para un usuario no admin y 200 con URL firmada (expira ≤ 300 s) para admin.
- [ ] El modal de admin muestra la imagen del comprobante y el código de transacción de una orden en `VERIFYING_PAYMENT`.
- [ ] Aprobar deja la orden en `PAID` y `verified_by_admin_id` con el id del admin.
- [ ] Rechazar deja la orden en `WAITING_PROOF` **sin** modificar el stock.
- [ ] Un segundo `verify` sobre la misma orden devuelve 409 y el stock no cambia.
- [ ] El admin ya no puede pasar una orden a `PAID` desde `PATCH /orders/:id/status` sin comprobante verificado (se quita `VERIFYING_PAYMENT → PAID` de las transiciones de ese endpoint).
- [ ] El cliente no puede seleccionar un PDF ni un archivo de más de 5 MB; el mensaje aparece antes del envío.
- [ ] La respuesta de `GET /orders/:id` para el cliente no contiene `s3_key` ni `s3_bucket`.
- [ ] Solo existe un formulario de subida de comprobante en el frontend.

## Fuera de alcance / futuro

- Comprobantes en PDF.
- Email al cliente cuando su pago es aprobado o rechazado.
- Conciliación automática con el banco.
