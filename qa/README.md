# Pruebas de QA contra la API local

Pruebas de caja negra: seguridad, flujo de compra, concurrencia y carga. Corren contra el stack de Docker de desarrollo (`docker compose up`).

- Crean sus propios datos (usuarios, productos, pedidos y una tarifa de envío con un prefijo `qa-<timestamp>`) y **los borran al terminar**, también si fallan.
- Las cuentas de prueba se crean por SQL y sus tokens se firman con el `JWT_SECRET` de `buuh-backend/.env`, para no chocar con los límites de registro y login.
- Cuando la API responde 429 (límite por minuto), esperan 61 s y reintentan, así que tardan unos minutos.

| Archivo | Qué prueba |
|---|---|
| `security.cjs` | Autenticación, JWT falsificados, permisos de admin, acceso a pedidos ajenos (IDOR), manipulación de precios y cantidades, validación de entrada, pago manual, firma y reenvío de webhooks, cabeceras y CORS. |
| `load.cjs` | Carreras por la misma pieza (aprobaciones y webhooks simultáneos), stock múltiple, ráfagas del mismo cliente, latencia de catálogo y fichas bajo carga, y panel del admin con 3000 pedidos. |
| `webhook-race.cjs` | Carrera aislada de N webhooks Deuna por la misma pieza (`node webhook-race.cjs 30`). |

```bash
node qa/security.cjs
node qa/load.cjs
```

Algunas pruebas simulan clientes distintos con `X-Forwarded-For`. Funcionan porque el backend de desarrollo tiene `TRUST_PROXY: uniquelocal, loopback` en `docker-compose.yml` (spec 016).

Salen con código 1 si alguna comprobación falla. Un fallo es un hallazgo: el nombre de la prueba dice el comportamiento esperado. Los resultados completos quedan en `buuh-qa-security.json` y `buuh-qa-load.json` en la carpeta temporal del sistema.

Las cifras de carga son del entorno de desarrollo (Docker en Windows), no de producción: sirven para comparar antes y después, no como capacidad absoluta.
