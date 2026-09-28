# 014 — Apartado de prendas al confirmar el pago y máquina de estados del pedido

**Estado:** Implementada (2026-09-27): tests unitarios del backend, prueba e2e contra la API (22/22) y verificación en navegador del cliente (carrito con pedido abierto, pago con prenda vendida, cancelación con reembolso) y del admin (aprobar, aprobar sin stock, rechazar con motivo, cancelar, marcar reembolsado, avisos).
**Área:** ambos
**Autor:** Christian (borrador: Claude)
**Fecha:** 2026-09-27

## Contexto y problema

Christian pidió revisar el flujo de pedidos (2026-09-27): ¿qué pasa si alguien con malas intenciones aparta prendas sin pagar o registra un comprobante falso?

Hoy:

1. **La prenda se aparta al crear el pedido, sin pagar** (`create-order.use-case.ts:65`). Para una pieza única, todos los demás ven "Pieza Agotada".
2. **El apartado no vence nunca.** No hay proceso que cancele pedidos sin pagar.
3. **No hay límites.** Una cuenta puede apartar todo el catálogo en un pedido; el único freno es el límite global de 100 peticiones por minuto por IP, y crear cuentas es gratis.
4. **El admin no puede rechazar ni cancelar desde el panel**: solo tiene "Aprobar" y "Enviar".
5. **El número de comprobante no se contrasta con nada.** Puede ser inventado o estar repetido en otra orden.

Además hay **cuatro errores** en el manejo del stock:

| # | Error | Consecuencia |
|---|---|---|
| E1 | El stock se lee sin bloquear la fila (`create-order.use-case.ts:44`) y se guarda el valor calculado. | Dos compras simultáneas de una pieza única salen las dos (sobreventa). |
| E2 | Rechazar por `PATCH /pagos/verificar` devuelve el stock pero deja la orden viva en `WAITING_PROOF` (`admin-verify-payment.use-case.ts:44`). | El cliente registra otro número, el admin aprueba y se vende una prenda que ya había vuelto a la tienda. |
| E3 | Cancelar esa orden devuelve el stock otra vez (`update-order-status.use-case.ts:54`). | Una pieza única queda con stock 2. |
| E4 | El panel aprueba con `PATCH /pedidos/:id/estado`, que no toca el pago. | Pedido `PAID` con pago `PENDING`: el historial de pagos no cuadra. |

La causa de fondo de E2–E4 es que **no hay una máquina de estados única.** `update-order-status` tiene una tabla de transiciones, pero `admin-verify-payment`, `register-payment-reference` y el webhook de Deuna cambian el estado por su cuenta, y cada uno maneja el stock a su manera.

## Decisiones (Christian, 2026-09-27)

- **La prenda se aparta (baja el stock) solo cuando se confirma que el pago llegó**:
  - pago manual (QR estático o transferencia): cuando el **admin aprueba**;
  - Deuna dinámico: cuando el **proveedor confirma** el cobro.

  Registrar el número de comprobante **no** aparta nada.
- **Rechazar un pago cancela la orden.** No hay segundo intento sobre la misma orden.
- **El cliente no puede cancelar pedidos.** Solo el admin, o el vencimiento automático.
- **Máximo 1 pedido abierto por cliente.** Abierto significa `PENDING_PAYMENT` o `VERIFYING_PAYMENT`.
- **Los pedidos sin pagar (`PENDING_PAYMENT`) vencen solos a las 24 h.** Los que están en `VERIFYING_PAYMENT` no vencen: el cliente dice que pagó y decide el admin.
- **No hay base de producción todavía.** La migración solo tiene que convertir los datos locales, aunque se escribe para cualquier base.

### Consecuencia de apartar al confirmar el pago

Mientras un pedido espera la revisión del admin, la prenda sigue a la venta. **Dos personas pueden pagar la misma pieza única.** Se la lleva la primera cuyo pago se confirma. Con la otra pasa esto:

- Al aprobar su pago, el sistema detecta que ya no hay stock.
- La orden se cancela por "sin stock" (`OUT_OF_STOCK`).
- El pago queda como **reembolso pendiente** (`REFUND_PENDING`) hasta que el admin devuelve el dinero y lo marca `REFUNDED`.

Para reducir estos casos:
- **Página de pago:** comprueba la disponibilidad y no muestra los datos de pago si una prenda ya se vendió. Avisa: "La prenda se aparta cuando confirmamos tu pago".
- **Panel del admin, avisos en cada pedido "Verificando":**
  - prenda ya no disponible;
  - otro pedido en verificación incluye la misma prenda, indicando cuál registró su pago primero.

## Alcance

**Incluye:**

- **Máquina de estados única** en el dominio (`domain/order-state-machine.ts`), con las transiciones permitidas y su efecto en el stock (**apartar** o **ninguno**). La aplica un solo servicio, `OrderTransitionService`, dentro de la transacción del llamador:
  - Cada transición es un `UPDATE` condicional (`WHERE id = :id AND status IN (:desde)`). Si no afecta filas, otro proceso ganó y se responde 409; en webhooks, se registra el evento sin error.
  - **Apartar:** `UPDATE products SET stock = stock - :q WHERE id = :id AND stock >= :q`, con los productos ordenados por id para evitar bloqueos cruzados. Si alguno no alcanza, se deshace todo y no se aparta ninguno.
  - `orders.stock_reserved` queda en `true` al apartar. Ninguna transición de esta spec libera stock; la columna existe para que la liberación futura (cancelar un pedido pagado) sea idempotente.
  - Todos los casos de uso que cambian el estado de una orden pasan por este servicio: registrar comprobante, webhook de Deuna, aprobar o rechazar, cancelar (admin), enviar, completar y vencimiento.
- **Crear pedido sin apartar.** Se valida que haya stock en ese momento, pero no se descuenta.
- **Límite de pedidos:** 1 pedido abierto por cliente (409 con el id del existente) y `POST /pedidos` a 5 por minuto por IP.
- **Aprobar y rechazar pagos:**
  - El admin **aprueba** el pago y la prenda se aparta; sin stock, la orden va a `OUT_OF_STOCK` con reembolso pendiente.
  - El admin **rechaza** con motivo obligatorio: la orden se cancela y el cliente ve el motivo.
- **El admin cancela pedidos sin pagar** (`PENDING_PAYMENT`).
- **Reembolsos:** `REFUND_PENDING → REFUNDED`, marcado por el admin.
- **Avisos en el panel**, calculados en el frontend a partir del listado completo que ya carga:
  - número de comprobante repetido en otra orden;
  - prenda no disponible;
  - otro pedido en verificación con la misma prenda;
  - más de 24 h en verificación.
- **Vencimiento automático** a las 24 h de los pedidos `PENDING_PAYMENT`. Un intervalo en el backend revisa cada 15 minutos (sin dependencia nueva).
- **Corrección de E1–E4.**

**NO incluye (explícitamente fuera de esta spec):**

- **Validar el comprobante contra el banco.** No hay API; el admin revisa su banco o su app Deuna antes de aprobar.
- **Bloquear cuentas por comprobantes falsos repetidos** (ver "Futuro").
- **Cancelar un pedido ya pagado con reembolso** (arrepentimiento, error de talla).
- **Notificaciones** por correo o WhatsApp.
- **Captcha o verificación de correo** al registrarse.

## Máquina de estados

Estados con stock apartado (`stock_reserved = true`): `PAID`, `SHIPPED`, `COMPLETED`.

| Desde | Hacia | Quién / qué | Stock | Pago |
|---|---|---|---|---|
| — | `PENDING_PAYMENT` | Cliente crea el pedido | ninguno (valida disponibilidad) | — |
| `PENDING_PAYMENT` | `VERIFYING_PAYMENT` | Cliente registra el número de comprobante | ninguno | nuevo pago manual `PENDING` |
| `PENDING_PAYMENT`, `VERIFYING_PAYMENT` | `PAID` | Admin aprueba, o Deuna confirma | **apartar** | `APPROVED` |
| `PENDING_PAYMENT`, `VERIFYING_PAYMENT` | `CANCELLED` (`OUT_OF_STOCK`) | Admin aprueba o Deuna confirma, pero ya no hay stock | ninguno | `REFUND_PENDING` |
| `VERIFYING_PAYMENT` | `CANCELLED` (`PAYMENT_REJECTED`) | Admin rechaza, con motivo | ninguno | `FAILED` |
| `PENDING_PAYMENT` | `CANCELLED` (`ADMIN_CANCELLED`) | Admin cancela | ninguno | cobro Deuna pendiente → `EXPIRED` |
| `PENDING_PAYMENT` | `CANCELLED` (`EXPIRED_UNPAID`) | Vencimiento a las 24 h, si no hay cobro Deuna vigente | ninguno | — |
| `PAID` | `SHIPPED` | Admin envía, con guía | ninguno | — |
| `SHIPPED` | `COMPLETED` | Admin | ninguno | — |

Notas:

- **Transiciones no listadas:** responden 409 "No se puede pasar de X a Y". `CANCELLED` y `COMPLETED` son finales.
- **El admin aprueba desde `VERIFYING_PAYMENT`**, porque es el pago manual que registró el cliente. `PENDING_PAYMENT → PAID` lo usa solo Deuna.
- **Webhook de Deuna aprobado para una orden `CANCELLED`** (`PAID_ON_CANCELLED_ORDER`, ya existente): el pago queda `REFUND_PENDING`.
- **`WAITING_PROOF` queda obsoleto:** ninguna transición llega a él. El valor sigue en el enum de Postgres (quitar valores de un enum no es práctico), y la migración convierte las órdenes que lo tengan.

## Comportamiento esperado

**Cliente**

- Hago mi pedido y **la prenda sigue a la venta** hasta que se confirma mi pago. En la página de pago leo: "La prenda se aparta cuando confirmamos tu pago. Si otra persona paga antes, te devolvemos el dinero".
- Si alguna prenda de mi pedido ya se vendió, la página de pago me lo dice y no me muestra los datos de pago. Me indica escribir por WhatsApp si quiero cambiarla.
- Si ya tengo un pedido abierto e intento comprar otra vez, veo "Ya tienes un pedido pendiente" y el botón "Ir a mi pedido". Si no lo pago, vence a las 24 h; si quiero cambiarlo antes, escribo por WhatsApp.
- No hay botón de cancelar.
- Si el admin rechaza mi pago, veo el pedido "Cancelado" con el motivo, por ejemplo "No recibimos la transferencia".
- Si pagué pero la prenda se vendió antes, veo el pedido "Cancelado: la prenda se vendió antes de confirmar tu pago" y "Reembolso pendiente", o "Reembolsado" cuando corresponda.

**Admin**

- En un pedido "Verificando" tengo **Aprobar pago** y **Rechazar pago**, con el recordatorio "Confirma en tu banco o en la app Deuna que el dinero llegó".
  - **Rechazar** pide el motivo (obligatorio, máximo 500 caracteres), que ve el cliente.
  - Si la prenda ya no está disponible, **Aprobar** me advierte antes: la orden se cancelará y quedará un reembolso pendiente.
- En un pedido "Pendiente" tengo **Cancelar pedido**, con nota opcional.
- En cada pedido "Verificando" veo avisos si:
  - el comprobante se repite en otro pedido;
  - alguna prenda ya no está disponible;
  - otro pedido en verificación tiene la misma prenda (y cuál registró primero);
  - lleva más de 24 h esperando.
- Tengo una sección **Reembolsos pendientes**, con "Marcar reembolsado" y nota opcional.

## Casos borde

- **Dos pagos de la misma pieza única confirmados a la vez** (dos admins, o admin y webhook): el `UPDATE` condicional de stock deja pasar a uno. El otro termina en `OUT_OF_STOCK` con reembolso pendiente.
- **Dos clientes crean pedido de la misma pieza:** los dos pedidos se crean, porque no se aparta nada. Lo decide el primer pago confirmado.
- **Pedido con varias prendas y una agotada al aprobar:** no se aparta ninguna y la orden entera va a `OUT_OF_STOCK`. No hay compras parciales.
- **Rechazar o aprobar dos veces el mismo pago:** el segundo intento responde 409 y no cambia nada.
- **Admin aprueba mientras Deuna confirma el mismo pedido:** gana una transición. La otra queda registrada (`ORDER_ALREADY_PAID` en el webhook) o responde 409 al admin, y el stock baja una sola vez.
- **El vencimiento coincide con el registro del comprobante:** gana el `UPDATE` condicional que llegue primero.
  - Si gana el vencimiento, el registro responde 409 "Tu pedido venció; haz uno nuevo".
  - Si gana el registro, la orden ya no está `PENDING_PAYMENT` y el vencimiento no la toca.
- **Número de comprobante repetido:** se compara normalizado (sin espacios, en mayúsculas). Solo se avisa; no se bloquea.
- **Cliente con un pedido `VERIFYING_PAYMENT`:** no puede crear otro hasta que el admin decida. Es intencional, para que un comprobante falso en revisión no permita abrir más pedidos.

## Contrato de API

Las rutas en español son las principales; se mantienen los alias en inglés.

### `POST /pedidos` (cambios)

- Ya no descuenta stock.
- **409** si el cliente tiene un pedido abierto:
  ```json
  { "statusCode": 409, "code": "OPEN_ORDER_EXISTS", "message": "Ya tienes un pedido pendiente", "orderId": "uuid" }
  ```
- Throttle: 5 por minuto.

### `GET /pedidos/:id` y `GET /pedidos/mis-pedidos` (cambios)

- Agregan `cancellation_reason`, `cancellation_note` y `cancelled_at`.
- `payments[].status` puede traer `REFUND_PENDING` o `REFUNDED`.
- La disponibilidad sale de `items[].product.stock`, que ya viene en la respuesta.

### `POST /pagos/subir-comprobante/:orderId` (cambios)

- Solo desde `PENDING_PAYMENT`. No toca el stock.
- **409** si la orden no está `PENDING_PAYMENT` (vencida, cancelada o ya en verificación).

### `PATCH /pagos/verificar/:paymentId` (cambios; lo pasa a usar el panel)

- **Body** (DTO validado):
  ```json
  { "is_approved": boolean, "admin_note"?: string }
  ```
  `admin_note` es obligatorio si `is_approved` es `false`; máximo 500 caracteres.
- Solo pagos `PENDING` de órdenes `VERIFYING_PAYMENT`. Si no, **409**.
- **Aprobar con stock:** `PAID`, pago `APPROVED` con `paid_at`, stock apartado. Responde `{ "outcome": "PAID" }`.
- **Aprobar sin stock:** `CANCELLED (OUT_OF_STOCK)`, pago `REFUND_PENDING`. Responde `{ "outcome": "OUT_OF_STOCK" }`.
- **Rechazar:** `CANCELLED (PAYMENT_REJECTED)`, pago `FAILED`, motivo en `orders.cancellation_note` y `payments.admin_note`. Responde `{ "outcome": "REJECTED" }`.

### `POST /pedidos/:id/cancelar` (alias `/orders/:id/cancel`) — nuevo, solo ADMIN

- **Body:** `{ "note"?: string }` (máximo 500).
- Solo desde `PENDING_PAYMENT`. Un cobro Deuna `PENDING` de la orden pasa a `EXPIRED`.
- **Respuestas:** **200** `{ id, status: "CANCELLED" }`; **409** si está en otro estado; **404** si no existe.

### `PATCH /pedidos/:id/estado` (cambios)

- Pasa por la máquina de estados y solo admite `SHIPPED` (desde `PAID`) y `COMPLETED` (desde `SHIPPED`).
- Para `PAID` o `CANCELLED` responde **400**, indicando usar "verificar pago" o "cancelar".

### `PATCH /pagos/:paymentId/reembolsado` (alias `/payments/:paymentId/refunded`) — nuevo, solo ADMIN

- **Body:** `{ "note"?: string }` (máximo 500).
- `REFUND_PENDING → REFUNDED` con `refunded_at`. **409** desde otro estado.

## Modelo de datos

**`orders`**

- `stock_reserved boolean NOT NULL DEFAULT false`
- `cancellation_reason`: enum `orders_cancellation_reason_enum` (`ADMIN_CANCELLED | PAYMENT_REJECTED | OUT_OF_STOCK | EXPIRED_UNPAID`), nullable
- `cancellation_note varchar(500)`, nullable
- `cancelled_at timestamptz`, nullable
- Índice parcial `("userId") WHERE status IN ('PENDING_PAYMENT','VERIFYING_PAYMENT')`
- Índice parcial `(created_at) WHERE status = 'PENDING_PAYMENT'`, para el vencimiento

**`payments`**

- Nuevos valores `REFUND_PENDING` y `REFUNDED` en `payments_status_enum`
- `admin_note varchar(500)`, nullable
- `refunded_at timestamptz`, nullable

**`products`:** `CHECK (stock >= 0)`.

**`payment_events`:** `payment_events_type_enum` agrega `PAID_WITHOUT_STOCK`.

### Migración `OrderReservationRules`

1. Columnas, enum, valores nuevos, índices y `CHECK`. `ALTER TYPE ... ADD VALUE` va fuera de la transacción si Postgres lo exige.
2. `stock_reserved = true` para las órdenes `PAID`, `SHIPPED` y `COMPLETED`.
3. Las órdenes `PENDING_PAYMENT` y `VERIFYING_PAYMENT` tenían el stock descontado con las reglas antiguas y con las nuevas no deben tenerlo: se **devuelve** su stock.
4. Las órdenes `WAITING_PROOF` no permiten saber si su stock ya se devolvió: se pasan a `CANCELLED (ADMIN_CANCELLED)` con la nota "Migración 014: revisar stock" y sin tocar el stock.
5. `down()` revierte el esquema, pero no el stock devuelto, y lo documenta.

## Seguridad

- **Autorización:** aprobar, rechazar, cancelar y marcar reembolsado son solo ADMIN (`JwtAuthGuard` + `RolesGuard`). Los ids usan `ParseUUIDPipe`.
- **Enumeración:** los avisos de comprobante repetido y de pedidos que compiten por la misma prenda solo existen en el panel del admin. El cliente nunca ve pedidos ajenos.
- **Abuso:**
  - 1 pedido abierto por cliente;
  - `POST /pedidos` a 5 por minuto;
  - registrar comprobante a 5 por minuto;
  - vencimiento de pedidos sin pagar.

  Un comprobante falso ya no retiene prendas.
- **Integridad del stock:**
  - transiciones condicionales y atómicas;
  - el stock solo baja una vez por orden (condición `stock_reserved = false`);
  - `CHECK (stock >= 0)` impide stock negativo.
- **Validación:** motivos y notas con `IsString`, `MaxLength(500)` y recortados. El motivo de rechazo lo ve el cliente y se muestra como texto, nunca como HTML.
- **Auditoría:** el `AuditInterceptor` ya registra las acciones del admin. El motivo queda en la orden y la nota en el pago.
- **Límite conocido:** el número de comprobante no prueba el pago. El panel lo recuerda junto a "Aprobar pago". Solo Deuna dinámico lo resuelve (spec 009, D1).

## Componentes afectados

**Backend**

- Nuevos:
  - `domain/order-state-machine.ts`
  - `application/services/order-transition.service.ts`
  - casos de uso `cancel-order`, `mark-payment-refunded` y `expire-unpaid-orders` (con el intervalo)
  - DTOs `verify-payment`, `cancel-order` y `refund-payment`
- Modificados:
  - casos de uso `create-order`, `register-payment-reference`, `admin-verify-payment`, `update-order-status`, `ship-order` y `handle-payment-webhook`
  - entidades `Order` y `Payment`
  - enums
  - migración `OrderReservationRules`
  - `order.controller.ts`, `payment.controller.ts` y sus módulos
- Tests de todo lo anterior.

**Frontend**

- `types/order.ts`
- Checkout en `carrito`: 409 `OPEN_ORDER_EXISTS`.
- `pedidos/[id]/pagar`: disponibilidad y aviso de apartado.
- `pedidos/[id]` y `perfil/pedidos`: motivo de cancelación y estado del reembolso.
- `productos/[slug]`: texto de pieza única.
- `admin/orders`: aprobar y rechazar con motivo, cancelar, avisos y reembolsos pendientes.
- `admin/page.tsx`, si muestra estados.

## Criterios de aceptación

- [x] Crear un pedido no cambia el stock; con stock insuficiente al crearlo responde 400.
- [x] Un cliente con un pedido `PENDING_PAYMENT` o `VERIFYING_PAYMENT` recibe 409 `OPEN_ORDER_EXISTS` con el id.
- [x] `POST /pedidos` responde 429 al superar 5 por minuto.
- [x] Registrar comprobante:
  - desde `PENDING_PAYMENT`: la orden pasa a `VERIFYING_PAYMENT` y el stock no cambia;
  - desde otro estado: 409.
- [x] Admin aprueba con stock: `PAID`, pago `APPROVED` con `paid_at`, stock descontado una vez y `stock_reserved = true`.
- [x] Admin aprueba sin stock: `CANCELLED (OUT_OF_STOCK)`, pago `REFUND_PENDING`, stock sin cambios, respuesta `OUT_OF_STOCK`.
- [x] Pedido con dos prendas y una agotada: al aprobar no se aparta ninguna.
- [x] Dos aprobaciones concurrentes de la misma pieza única (stock 1) en pedidos distintos: exactamente una `PAID` y la otra `OUT_OF_STOCK`, con stock final 0. Se prueba con un script contra Postgres real.
- [x] Rechazar sin motivo: 400.
- [x] Rechazar con motivo: `CANCELLED (PAYMENT_REJECTED)`, nota guardada, pago `FAILED` y stock sin cambios.
- [x] Aprobar o rechazar un pago que no está `PENDING`: 409, sin cambios.
- [x] `PATCH /pedidos/:id/estado`:
  - `PAID` o `CANCELLED`: 400;
  - `SHIPPED` desde `PAID`: 200;
  - `SHIPPED` desde `VERIFYING_PAYMENT`: 409.
- [x] Cancelar (admin):
  - desde `PENDING_PAYMENT`: 200, con el cobro Deuna pendiente pasado a `EXPIRED`;
  - desde `VERIFYING_PAYMENT`: 409;
  - un cliente: 403.
- [x] Webhook de Deuna aprobado:
  - sobre `PENDING_PAYMENT` o `VERIFYING_PAYMENT` con stock: `PAID` y stock apartado una vez;
  - sin stock: `CANCELLED (OUT_OF_STOCK)`, pago `REFUND_PENDING` y evento `PAID_WITHOUT_STOCK`;
  - sobre una orden `CANCELLED`: pago `REFUND_PENDING`.
- [x] Marcar reembolsado:
  - `REFUND_PENDING` → `REFUNDED` con `refunded_at`;
  - desde otro estado: 409;
  - un no admin: 403.
- [x] Vencimiento:
  - `PENDING_PAYMENT` de más de 24 h → `CANCELLED (EXPIRED_UNPAID)`;
  - con un cobro Deuna vigente no se vence;
  - `VERIFYING_PAYMENT` nunca vence.
- [x] Migración, probada en la base local:
  - stock devuelto a las órdenes `PENDING_PAYMENT` y `VERIFYING_PAYMENT`;
  - `stock_reserved = true` en las órdenes `PAID`, `SHIPPED` y `COMPLETED`;
  - existe el `CHECK (stock >= 0)`.
- [x] Frontend, cliente:
  - la página de pago oculta los datos de pago si una prenda no está disponible y muestra el aviso de apartado;
  - el checkout lleva al pedido existente ante el 409;
  - el cliente ve el motivo de la cancelación y el estado del reembolso.
- [x] Frontend, admin:
  - ve Aprobar, Rechazar con motivo y Cancelar;
  - ve los cuatro avisos y la sección de reembolsos.

## Fuera de alcance / futuro

- **Bloqueo de cuentas por abuso:** por ejemplo, tras 3 pagos rechazados en 30 días. Tiene sentido cuando haya casos reales.
- **Cancelar un pedido pagado con reembolso**, para lo que se liberaría el stock usando `stock_reserved`.
- **Avisar al cliente** por correo o WhatsApp de aprobaciones, rechazos y reembolsos.
- **Verificación de correo** al registrarse.
- **Deuna dinámico real** (spec 009, D1): elimina los comprobantes falsos.

## Desviaciones durante la implementación

- **Filtro global de excepciones:** conserva los campos extra de los errores 4xx, como `code` y `orderId` del 409 `OPEN_ORDER_EXISTS`. Antes los descartaba y el frontend no podía llevar al cliente a su pedido abierto. En los 5xx no agrega nada.
- **Prenda vendida en la página de pago:** en lugar de solo ocultar los datos de pago, se ofrece registrar el comprobante con el texto "¿Ya pagaste?". Si el admin lo aprueba, el pedido pasa a `OUT_OF_STOCK` con reembolso pendiente, que es la ruta de reembolso ya prevista.
- **Dashboard del admin:** el ingreso total solo suma los pedidos `PAID`, `SHIPPED` y `COMPLETED`.
- **`POST /pedidos`:** exige al menos 1 ítem y como máximo 50.
