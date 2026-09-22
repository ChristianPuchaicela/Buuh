<!--
Copiar este archivo a NNN-nombre-corto.md (NNN = próximo número de 3 dígitos, ver specs/README.md).
Llenar TODAS las secciones. Si alguna no aplica, escribir "No aplica" y por qué — no borrarla.
Esta spec se aprueba ANTES de escribir código. Si el código termina necesitando algo distinto,
esta spec se actualiza primero, y recién después el código.
-->

# NNN — Título corto de la feature/cambio

**Estado:** Draft
**Área:** backend / frontend / ambos
**Autor:** 
**Fecha:** 

## Contexto y problema

¿Qué problema resuelve esto? ¿Qué pasa hoy sin este cambio? ¿Quién lo pidió y por qué (si aplica)?

## Alcance

**Incluye:**
-

**NO incluye (explícitamente fuera de esta spec):**
-

## Comportamiento esperado

Descrito desde la perspectiva del usuario (cliente, admin), no de la implementación. Usar casos concretos:

- Como [rol], cuando [acción], entonces [resultado].

## Casos borde

Qué pasa cuando:
- El input es inválido / está vacío / excede límites
- El recurso no existe / ya fue modificado por otra request (condición de carrera)
- El usuario no tiene permisos
- Falla una dependencia externa (S3, base de datos, etc.)
- Se repite la misma acción dos veces (idempotencia)

## Contrato de API

_(Si esta spec no toca el backend, escribir "No aplica".)_

### `MÉTODO /ruta`

**Auth:** ninguna / `JwtAuthGuard` / `JwtAuthGuard` + `RolesGuard(ADMIN)`

**Request:**
```json
{}
```

**Response — éxito (2xx):**
```json
{}
```

**Response — errores:**
| Código | Cuándo |
|---|---|
| 400 | |
| 401 | |
| 403 | |
| 404 | |

## Modelo de datos

_(Si no hay cambios de entidades/esquema, escribir "No aplica".)_

- Entidad afectada:
- Columnas nuevas/modificadas:
- ¿Requiere migración o dato por defecto para filas existentes?

## Seguridad

_(Obligatoria. No se aprueba una spec sin esto completo.)_

- ¿Quién puede ejecutar esta acción? ¿Cómo se verifica (guard, ownership check)?
- ¿Qué pasa si alguien intenta ejecutarla sin ser el dueño del recurso? (ver el fix de IDOR en `upload-payment-evidence` como referencia del tipo de pregunta a hacerse)
- ¿Se loguea esta acción en auditoría? ¿Hay datos sensibles que NO deban quedar en ese log (contraseñas, tokens, datos de pago)?
- ¿Hay superficie nueva para rate-limiting / abuso (ej. un endpoint público nuevo)?

## Componentes afectados

Mapear a la arquitectura real del repo, no inventar estructura nueva sin razón:

- Backend: `application/use-cases/...`, `application/dtos/...`, `presentation/controllers/...`, `infrastructure/...`
- Frontend: `app/...` (páginas), `components/...`, `store/...`

## Criterios de aceptación

Lista verificable. Cada ítem debería poder convertirse en un test (`*.spec.ts`) casi literal.

- [ ]
- [ ]
- [ ]

## Fuera de alcance / futuro

Qué se decidió explícitamente NO resolver ahora, para no reabrir la discusión en cada review.
