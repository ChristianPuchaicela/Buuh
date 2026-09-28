# Specs de Buuh (Spec-Driven Development, enfoque spec-anchored)

Esta carpeta es la fuente de verdad de **qué** construye cada feature o cambio de comportamiento en Buuh, **antes** de que exista una línea de código. No es documentación que se escribe después para justificar lo hecho — es al revés: el código se juzga contra la spec, no la spec contra el código.

## Qué significa "spec-anchored" acá

- La spec se escribe y se aprueba **antes** de implementar.
- Si durante la implementación el comportamiento necesita cambiar, **se actualiza la spec primero**, en el mismo PR/sesión, y después el código. Nunca al revés.
- Los tests (`*.spec.ts` en el backend) se derivan de los "Criterios de aceptación" de la spec — si un criterio no tiene test, la spec no está implementada, sin importar que el código "funcione".
- Una spec sin sección de seguridad completa no se aprueba. Este proyecto ya pagó el costo de features sin ese chequeo (ver la auditoría previa: IDOR en pagos, contraseñas en texto plano en logs).
- Cambios triviales (typo, ajuste de estilo, fix de un bug de una línea sin cambio de comportamiento) **no** necesitan spec. Todo lo demás — endpoint nuevo, cambio de flujo, nueva entidad, cambio de reglas de negocio — sí.

## Ciclo de vida de una spec

```
Draft → Aprobada → En progreso → Implementada
                         ↓
                    Divergente (el código se desvió; hay que decidir: ¿se actualiza
                    la spec para reflejar la realidad, o se corrige el código?)
```

| Estado | Qué significa |
|---|---|
| `Draft` | Se está escribiendo/discutiendo. No se implementa todavía. |
| `Aprobada` | Lista para implementar tal cual está escrita. |
| `En progreso` | Hay código en desarrollo siguiéndola. |
| `Implementada` | El comportamiento descrito existe, tiene tests, y coincide con la spec. |
| `Divergente` | El código y la spec ya no coinciden. Requiere resolución explícita antes de seguir tocando esa área. |

## Cómo crear una spec nueva

1. Copiar [`TEMPLATE.md`](./TEMPLATE.md) a `NNN-nombre-corto.md`, con `NNN` como el próximo número de 3 dígitos (ver índice abajo).
2. Llenar todas las secciones. Si una sección no aplica, escribir explícitamente "No aplica" y por qué — no borrarla.
3. Revisar juntos antes de escribir código.
4. Actualizar el índice de esta tabla y el estado a medida que avanza.

## Índice de specs

| # | Nombre | Estado | Área |
|---|---|---|---|
| [001](./001-dockerizacion.md) | Dockerización de backend y frontend | Implementada | infraestructura |
| [002](./002-deploy-backend-railway.md) | Deploy del backend en Railway | Draft — confirmar Railway vs. Render | backend |
| [003](./003-deploy-frontend-vercel.md) | Deploy del frontend en Vercel | Draft — depende de 002 | frontend |
| [004](./004-dominio-godaddy-dns.md) | Dominio propio (GoDaddy) y DNS | Draft — depende de 002 y 003 | infraestructura |
| [005](./005-testing.md) | Testing (e2e backend, frontend, CI) | Draft — confirmar stack de frontend | backend / frontend |
| [006](./006-color-de-marca.md) | Color de marca (#7A0710) en acentos clave | Implementada | frontend |
| [007](./007-accesibilidad.md) | Accesibilidad (hallazgos tipo WAVE) | Implementada | frontend |
| [008](./008-verificacion-de-pagos.md) | Verificación de pagos: datos bancarios únicos y comprobante visible para el admin | Reemplazada — comprobantes por WhatsApp, sin subida de imágenes | ambos |
| [009](./009-pagos-con-deuna.md) | Pagos con Deuna (QR dinámico con confirmación automática) | Implementada: QR estático de Deuna como método definitivo (Fase 0); cobro dinámico listo con proveedor simulado, adaptador real sin prioridad | ambos |
| [010](./010-checkout-y-sesion.md) | Checkout y sesión robustos | Implementada (verificación manual; tests pendientes de 005) | frontend |
| [011](./011-tipografia-y-producto-en-movil.md) | Tipografía de marca y tarjeta de producto usable en móvil | Implementada (verificación manual; tests pendientes de 005) | frontend |
| [012](./012-accesibilidad-teclado-y-dialogos.md) | Accesibilidad: teclado, diálogos y landmarks | Implementada (verificación manual; reduced-motion sin verificar en navegador; tests pendientes de 005) | frontend |
| [013](./013-subida-de-imagenes-de-producto.md) | Subida de imágenes de producto (guardadas en la base de datos) | Implementada | ambos |
| [014](./014-apartado-y-estados-del-pedido.md) | Apartado de prendas al confirmar el pago y máquina de estados del pedido | Implementada | ambos |
| [015](./015-seo.md) | SEO: páginas de producto indexables, sitemap y vista previa al compartir | Implementada — falta dominio (spec 004) para indexar | frontend |
| [016](./016-endurecimiento-antes-del-lanzamiento.md) | Endurecimiento antes del lanzamiento (proxy, login, dependencias, índices, panel paginado) | Implementada | ambos |

### Diferido (sin spec todavía, a propósito)

| Ítem | Por qué no tiene spec todavía |
|---|---|
| Cache en Redis | No hay un cuello de botella real identificado. Especificarlo ahora sería inventar un requisito. Se escribe la spec el día que un endpoint concreto lo necesite (ej. `/products` bajo carga real, o rate limiting distribuido si se agregan más instancias del backend). |

## Estructura de una spec

Ver [`TEMPLATE.md`](./TEMPLATE.md). Resumen de las secciones y por qué existen:

- **Contexto y problema** — por qué esto importa, qué pasa si no se hace.
- **Alcance** — qué entra y qué explícitamente NO entra (evita scope creep silencioso).
- **Comportamiento esperado** — casos de uso normales, en el lenguaje del usuario, no de la implementación.
- **Casos borde** — qué pasa cuando algo falla, está vacío, es concurrente, es inválido.
- **Contrato de API** (si aplica) — endpoint, método, request/response, códigos de estado. Esto es lo que el frontend y el backend acuerdan antes de que ninguno de los dos escriba código.
- **Modelo de datos** (si aplica) — entidades/columnas nuevas o modificadas.
- **Seguridad** — quién puede hacer esto, quién no, qué se audita, qué se valida. Obligatoria, sin excepción.
- **Criterios de aceptación** — lista verificable, uno a uno se convierte en un test.
- **Fuera de alcance / futuro** — lo que se decidió NO hacer ahora, para no reabrir la discusión cada vez.
