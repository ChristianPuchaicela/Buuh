# 004 — Dominio propio (GoDaddy) y DNS

**Estado:** Draft — bloqueada hasta que existan las specs 002 y 003 desplegadas
**Área:** infraestructura
**Autor:** Christian
**Fecha:** 2026-09-22

## Contexto y problema

Vercel y Railway dan URLs gratuitas (`*.vercel.app`, `*.up.railway.app`) que alcanzan para desarrollar y probar, pero no para lanzar la tienda al público con una marca propia. El dominio se compra en GoDaddy — **esa compra es una acción del usuario, no algo que se automatice acá** (es una transacción con dinero real; yo no la ejecuto).

## Alcance

**Incluye:**
- Qué registros DNS crear en GoDaddy para apuntar el dominio al frontend (Vercel) y, si aplica, a un subdominio del backend (Railway).
- Actualizar `ALLOWED_ORIGINS` (backend) y `NEXT_PUBLIC_API_URL` (frontend) una vez el dominio esté activo.
- Verificar que el certificado SSL se emite correctamente para el dominio propio en ambas plataformas.

**NO incluye:**
- La compra en sí del dominio (acción manual del usuario en GoDaddy).
- Email corporativo (`@tudominio.com`) — es un servicio aparte (Google Workspace, etc.), no cubierto acá.

## Comportamiento esperado

- Como visitante, entro a `https://tudominio.com` y veo la tienda (no un placeholder de GoDaddy ni un error de certificado).
- Como visitante, `https://www.tudominio.com` también funciona (redirige al dominio raíz o sirve el mismo sitio, a decidir cuál).
- El backend queda accesible en `https://api.tudominio.com` (recomendado) o se mantiene en la URL de Railway si no se quiere gastar un subdominio en esto todavía — a decidir al aprobar esta spec.

## Casos borde

- Mientras se propaga el DNS (puede tardar hasta 24-48h), el dominio viejo (`*.vercel.app` / `*.up.railway.app`) debe seguir funcionando — no se apaga nada hasta confirmar que el dominio propio resuelve bien.
- Si se usa `api.tudominio.com` para el backend, hay que actualizar `ALLOWED_ORIGINS` para que siga incluyendo el dominio del frontend (no el del backend) — son cosas fáciles de confundir.
- Certificados SSL: tanto Vercel como Railway los emiten automáticamente (Let's Encrypt) al verificar el dominio — no hay que comprar ni subir un certificado a mano en GoDaddy.

## Contrato de API

No aplica.

## Modelo de datos

No aplica.

## Seguridad

- Activar el lock de transferencia de dominio y 2FA en la cuenta de GoDaddy (evita robo de dominio) — operativo, no de código, pero se deja como criterio de aceptación.
- Una vez el dominio propio esté activo, `ALLOWED_ORIGINS` se actualiza para usarlo — y en algún punto se puede retirar el origin de `*.vercel.app` si ya no se necesita para nada público (los previews de PR seguirán sin acceso a la API según lo definido en la spec 003).
- Confirmar que el subdominio del backend (si se crea `api.tudominio.com`) no queda indexado/expuesto de forma que invite a probarlo directamente como si fuera el sitio — no es un problema de seguridad real (el backend ya valida todo del lado del servidor), pero conviene no promocionarlo.

## Componentes afectados

- Configuración externa: panel de DNS de GoDaddy, panel de dominios de Vercel, panel de dominios de Railway.
- Backend: variable `ALLOWED_ORIGINS` (Railway) actualizada con el dominio final.
- Frontend: variable `NEXT_PUBLIC_API_URL` (Vercel) actualizada si se usa `api.tudominio.com`.

## Criterios de aceptación

- [ ] `https://tudominio.com` sirve el frontend con certificado SSL válido (candado verde, sin warnings).
- [ ] `https://www.tudominio.com` funciona (redirect o sirve el mismo sitio — según lo que se decida).
- [ ] El backend responde correctamente en su dominio final (propio o el de Railway, según se decida), con SSL válido.
- [ ] Login/checkout de punta a punta funcionan usando el dominio final, no las URLs de Vercel/Railway.
- [ ] `ALLOWED_ORIGINS` en Railway refleja el dominio final del frontend.
- [ ] 2FA y lock de transferencia activados en la cuenta de GoDaddy.

## Fuera de alcance / futuro

- Email corporativo sobre el dominio.
- CDN/WAF adicional (Cloudflare delante de Vercel, por ejemplo) — se evalúa si hace falta más adelante.
