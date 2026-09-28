# 013 — Subida de imágenes de producto (guardadas en la base de datos)

**Estado:** Implementada — verificación manual y tests (2026-09-27). Aprobada el mismo día con D1 = no migrar las URLs externas existentes.
**Área:** ambos
**Autor:** Christian (borrador: Claude)
**Fecha:** 2026-09-27

## Contexto y problema

Hoy el admin crea productos **pegando URLs** de imágenes (`ProductForm`, campo "Galería"). Eso obliga a subir cada foto a otro sitio primero. Además las imágenes quedan fuera de control de Buuh (si el sitio externo la borra, el producto queda sin foto), con tamaños arbitrarios (fotos de celular de 3–8 MB) y hotlinking a terceros (hallazgo I4 de la auditoría del 2026-09-27).

Christian pidió (2026-09-27) **subir el archivo** desde el formulario y **guardarlo en la base de datos** (Postgres), sin servicios externos de almacenamiento (quiere dejar AWS S3; ver spec 008).

### ¿Es razonable guardar imágenes en Postgres?

Sí, a la escala de Buuh y con dos condiciones:
1. **Comprimir al subir.** Cada foto se redimensiona (máximo 1600 px del lado mayor) y se convierte a WebP (~100–250 KB en lugar de 3–8 MB).
2. **Caché agresiva al servir.** Cada imagen tiene una URL que nunca cambia de contenido, así que se sirve con `Cache-Control: public, max-age=31536000, immutable`. El navegador la descarga una sola vez y la base no se consulta en cada visita.

Estimación: 500 productos × 4 fotos × ~200 KB ≈ **400 MB**. Postgres lo maneja bien, pero ocupa espacio del plan de la base y hace más pesados los backups.

**Cuándo dejaría de ser buena idea:** miles de productos o mucho tráfico. Por eso el almacenamiento queda detrás de un puerto (`ImageStorage`), como los pagos: pasar a Cloudinary o R2 más adelante es escribir otro adaptador y migrar datos, sin tocar el frontend.

## Decisiones pendientes

- **D1. Productos existentes con URLs externas.** Se siguen mostrando tal cual (la app acepta ambos tipos). **Recomendado:** no migrarlos automáticamente. El admin los reemplaza cuando edite cada producto, y si se quiere, más adelante se hace un script de migración aparte.

## Alcance

**Incluye:**
- Backend:
  - Tabla `product_images` (binario WebP + metadatos) y puerto `ImageStorage` con adaptador Postgres.
  - `POST /imagenes` (admin, multipart): valida, procesa con `sharp` y guarda.
  - `GET /imagenes/:id` (público): sirve la imagen con caché inmutable y `ETag`.
  - Al guardar un producto, sus imágenes subidas quedan asociadas a él. Al eliminarlo, se borran.
- Frontend:
  - En `ProductForm`, los campos de URL se reemplazan por un selector de archivos (varios a la vez).
  - Vista previa, progreso, quitar, y mover a la izquierda/derecha (la primera es la portada).
  - Los productos que ya tienen URLs externas las muestran y permiten quitarlas, pero no se pueden agregar URLs nuevas.
  - Helper `imageSrc()` en todas las pantallas que muestran fotos de producto: resuelve rutas `/imagenes/...` contra la URL del API y deja las URLs externas como están.
- Configuración:
  - CSP del frontend: `img-src` incluye el origen del API (en dev es `http://localhost:3000`, que hoy bloquearía `img-src ... https:`).
  - `helmet` del backend con `Cross-Origin-Resource-Policy: cross-origin` para la ruta de imágenes (con el valor por defecto `same-origin` el navegador bloquea la imagen en otro origen).
- Migración de TypeORM para la tabla nueva.

**NO incluye (explícitamente fuera de esta spec):**
- Comprobantes de pago (spec 008): son datos privados y **no** deben ir a un endpoint público.
- Migración automática de las URLs externas existentes (D1).
- Recorte o edición de imágenes en el navegador.
- Limpieza programada de imágenes huérfanas (subidas pero nunca asociadas a un producto): se deja un criterio para identificarlas, pero el borrado periódico queda para después.
- `next/image` y tamaños múltiples por dispositivo (spec de performance).

## Comportamiento esperado

- Como **admin**, en "Nuevo producto" o "Editar producto" toco **"Agregar fotos"**, elijo una o varias imágenes del computador o del celular y veo cada una con barra de progreso y luego su miniatura.
- Como **admin**, puedo quitar una foto o moverla. La primera es la portada que se ve en el catálogo.
- Como **admin**, si elijo un archivo que no es imagen o pesa más de 8 MB, veo el error en esa miniatura y las demás siguen subiéndose.
- Como **admin**, al guardar el producto se guarda con sus fotos. Si subo fotos y cancelo sin guardar, esas fotos no aparecen en ningún lado.
- Como **cliente**, veo las fotos igual que ahora, pero cargan más rápido (WebP comprimido) y quedan en caché.
- Una foto de celular con ubicación GPS **no** conserva esa ubicación al publicarse (se eliminan los metadatos EXIF).

## Casos borde

- **Archivo que dice ser imagen pero no lo es** (extensión o `mimetype` falsos): se rechaza por firma binaria real (JPEG, PNG, WebP), como ya hace `upload-payment-evidence`. 400.
- **Imagen corrupta o que `sharp` no puede decodificar:** 400 "La imagen está dañada o no es compatible".
- **Imagen enorme en píxeles** (ej. 20000×20000, posible "bomba de descompresión"): `sharp` se configura con un límite de píxeles (`limitInputPixels`, ~50 MP). Si lo supera, 400.
- **Foto girada** (celular vertical con orientación EXIF): se aplica la rotación antes de quitar los metadatos, para que no quede de lado.
- **GIF o SVG:** no se aceptan. El SVG puede contener scripts y el GIF animado no aporta en fichas de producto.
- **`GET /imagenes/:id` de un id inexistente o mal formado:** 404 (id no-UUID → 404 también, sin revelar nada).
- **Producto guardado con una `/imagenes/:id` que no existe o ya está asociada a otro producto:** 400 al guardar el producto. Evita que un producto "robe" imágenes de otro.
- **Eliminar producto:** se borran sus imágenes. Las URLs externas no se tocan.
- **Subida interrumpida:** no queda nada guardado (se guarda recién después de procesar con éxito).

## Contrato de API

### `POST /imagenes` (alias `POST /images`)

**Auth:** `JwtAuthGuard` + `RolesGuard(ADMIN)`. Throttle propio: 30 por minuto.

**Request:** `multipart/form-data`, campo `file` (1 archivo, máximo 8 MB).

**Response — 201:**
```json
{ "id": "uuid", "url": "/imagenes/uuid", "width": 1200, "height": 1600, "size_bytes": 184321, "mime": "image/webp" }
```

| Código | Cuándo |
|---|---|
| 400 | Sin archivo, no es JPEG/PNG/WebP real, dañada, supera 50 MP |
| 401 / 403 | Sin sesión / no admin |
| 413 | Más de 8 MB |

### `GET /imagenes/:id` (alias `GET /images/:id`)

**Auth:** ninguna (son fotos públicas del catálogo). Sin throttle (un catálogo carga muchas imágenes a la vez; la caché del navegador evita repeticiones).

**Response — 200:** los bytes, con los encabezados:
- `Content-Type: image/webp`
- `Cache-Control: public, max-age=31536000, immutable`
- `ETag: "<sha256>"`
- `X-Content-Type-Options: nosniff`
- `Cross-Origin-Resource-Policy: cross-origin`

`If-None-Match` con el mismo ETag → 304.

| Código | Cuándo |
|---|---|
| 404 | No existe |

### `POST /productos` y `PATCH /productos/:id` (cambio)

`images_urls` acepta dos tipos de valor:
- rutas `/imagenes/<uuid>`: tienen que existir y no pertenecer a otro producto;
- URLs `https://` existentes (compatibilidad, D1).

## Modelo de datos

**Entidad nueva `ProductImage` (`product_images`):**
- `id` uuid
- `data` bytea (WebP procesado)
- `mime` varchar
- `width` int
- `height` int
- `size_bytes` int
- `sha256` varchar(64) (ETag)
- `product` ManyToOne nullable (`onDelete: CASCADE`)
- `uploaded_by_id` uuid nullable
- `created_at` timestamptz

La columna `data` es `select: false`: nunca viaja en listados, solo en `GET /imagenes/:id`.

`products.images_urls` no cambia de tipo (sigue siendo un arreglo de strings).

**Migración:** crea la tabla y un índice por `product`. Sin cambios en datos existentes.

## Seguridad

- **Subir:** solo `ADMIN` (guard + roles). Throttle de 30 subidas por minuto.
- **Validación:** firma binaria real, más re-codificación completa con `sharp`. Re-codificar neutraliza archivos "políglotas" (imagen válida con otro contenido escondido), porque lo que se guarda es una imagen nueva generada por el servidor, nunca el archivo original.
- **Privacidad:** se eliminan todos los metadatos (EXIF, GPS, modelo de cámara) antes de guardar.
- **DoS:** límite de 8 MB de entrada y de 50 MP de píxeles, y el procesamiento corre en el pool de `sharp`, no en el event loop.
- **Servir:** `GET /imagenes/:id` es público por diseño (fotos del catálogo). No se usa para comprobantes de pago ni ningún dato privado. `nosniff` y `Content-Type` fijo evitan que el navegador interprete la respuesta como otra cosa.
- **Asociación:** un producto solo puede usar imágenes sin producto o suyas propias. Así un admin no puede, por error, vaciar las fotos de otro producto.
- **Auditoría:** la subida (POST) la registra el `AuditInterceptor` sin el binario (el body multipart no llega a `req.body` como archivo).

## Componentes afectados

- **Backend:**
  - `domain`: puerto `application/ports/image-storage.port.ts`.
  - `infrastructure/database/entities/product-image.entity.ts` + `ENTITIES`, y la migración.
  - `infrastructure/image-storage/postgres-image.storage.ts` y `infrastructure/services/image-processor.service.ts` (sharp).
  - Casos de uso `upload-product-image`, `get-product-image` y `link-product-images` (usado por crear/actualizar producto).
  - `presentation/controllers/image.controller.ts` y un módulo nuevo.
  - `create-product` / `update-product` / `delete-product` (asociar y borrar).
  - `main.ts` (CORP), `package.json` (+ `sharp`).
- **Frontend:**
  - `components/admin/ProductForm.tsx` y `components/admin/ImageUploader.tsx` (nuevo).
  - `lib/image-src.ts` (nuevo), aplicado en ProductCard, ficha de producto, carrito, pedidos, admin y wishlist.
  - `next.config.ts` (CSP `img-src`).

## Criterios de aceptación

Verificado el 2026-09-27:
- **Tests unitarios:** 108 en total. Los nuevos cubren el procesador de imágenes con `sharp` real, la asociación de imágenes y el controlador.
- **Prueba de API de punta a punta:** 14 pasos contra la base local.
- **Navegador:** formulario del admin, ficha pública y borrado.
- **Rol de admin:** la cuenta de prueba se promovió a ADMIN solo durante la prueba y luego volvió a CUSTOMER.

- [x] Un admin sube un JPEG de celular de 4 MB: se guarda como WebP de ≤ 1600 px y menos de 400 KB, y la respuesta trae `url` `/imagenes/<id>`. *(Probado con 5,9 MB → 1600×1200, 62 KB.)*
- [x] La imagen guardada no tiene metadatos EXIF (verificado leyendo los bytes servidos). *(Entrada con marca de cámara y GPS; la salida no tiene EXIF.)*
- [x] Una foto con orientación EXIF 90° se ve derecha. *(Test unitario: 400×200 con orientación 6 → 200×400.)*
- [x] Un archivo `.jpg` que en realidad es texto → 400. Un SVG → 400. Un GIF → 400. *(GIF en el test unitario.)*
- [x] Un archivo de más de 8 MB → 413.
- [x] Un usuario no admin recibe 403 al subir. *(Guard de roles, el mismo de los demás endpoints admin. Sin sesión → 401, probado.)*
- [x] `GET /imagenes/:id` responde 200 con `Content-Type: image/webp`, `Cache-Control` inmutable y `ETag`; con `If-None-Match` igual responde 304; un id inexistente → 404. *(Id mal formado → 404 también.)*
- [x] La imagen se muestra en el frontend (dev: `localhost:3002` → `localhost:3000`) sin bloqueo de CSP ni CORP. *(Tabla del admin, ficha pública y vistas previas `blob:`; sin errores de CSP en consola.)*
- [x] Crear un producto con imágenes subidas las asocia a ese producto. Otro producto que intente usar esas mismas rutas recibe 400.
- [x] Eliminar el producto borra sus imágenes de `product_images`.
- [x] Los productos existentes con URLs externas siguen viéndose. *(Un producto mixto, con subidas y URL externa, se creó correctamente; el uploader marca las externas como "Link externo".)*
- [x] En `ProductForm` ya no hay campos para pegar URLs. Se pueden subir varias fotos, reordenarlas y quitarlas, y un error en una no detiene las demás.
- [x] Tests unitarios de validación (firma, tamaño, píxeles), asociación y controlador.

## Cambios y hallazgos durante la implementación

- **Editar y eliminar productos respondían 404** porque el formulario usaba el `id` en la URL y el backend busca por `slug`. Se corrigió para usar `slug`, y el formulario ahora vuelve a `/admin/products` en lugar de la tienda pública.
- **Errores de validación:** `PATCH /productos/:slug` convertía cualquier error en 404. Ahora deja pasar los errores HTTP, como el 400 de imágenes inválidas.
- **URLs externas:** se aceptan `http(s)://`, no solo `https://`, para no romper productos existentes. El frontend ya no permite agregar URLs nuevas.
- **CSP:** también necesitó `blob:` en `img-src`, para las vistas previas del uploader.
- **Imágenes huérfanas:** confirmado el caso (fotos subidas cuando falla el guardado del producto). La limpieza periódica sigue fuera de alcance.

## Fuera de alcance / futuro

- Script para migrar las URLs externas existentes a `product_images`.
- Borrado periódico de imágenes huérfanas (identificables con `product IS NULL AND created_at < now() - 1 day`).
- Pasar a Cloudinary/R2 con otro adaptador de `ImageStorage` si el volumen crece.
- Tamaños múltiples (miniatura/ficha) y `next/image`.
