// Pruebas de seguridad y funcionales del flujo de compra contra la API local.
const L = require('./lib.cjs');
const { call, check, sql, TAG } = L;

(async () => {
  sql(`INSERT INTO shipping_rates (province, city, cost) VALUES ('${TAG}', '${TAG}', 4.50)`);
  const P = L.product('Pieza QA', { stock: 1, price: 30 });
  const MULTI = L.product('Multi QA', { stock: 5, price: 10 });
  const HIDDEN = L.product('Oculta QA', { stock: 3, active: false });
  const A = L.makeUser('a');
  const B = L.makeUser('b');
  const ADMIN = L.makeUser('admin', 'ADMIN');
  const addr = L.address();

  // ───────────── 1. Autenticación y sesión ─────────────
  const noAuth = await Promise.all([
    call('POST', '/pedidos', { body: {} }),
    call('GET', '/pedidos/mis-pedidos'),
    call('GET', '/pedidos'),
    call('POST', `/pagos/subir-comprobante/${L.randomUUID()}`, { body: { transaction_code: 'X' } }),
    call('GET', '/autenticacion/perfil'),
  ]);
  check('auth', 'sin token → 401 en endpoints protegidos', noAuth.every((r) => r.status === 401), noAuth.map((r) => r.status));

  const forged = L.jwt({ sub: A.id, email: A.email, role: 'ADMIN' }, 'secreto-adivinado');
  const none = L.jwt({ sub: A.id, email: A.email, role: 'ADMIN' }, undefined, { alg: 'none', typ: 'JWT' });
  const [p0, h0] = A.token.split('.');
  const tampered = `${p0}.${Buffer.from(JSON.stringify({ sub: A.id, email: A.email, role: 'ADMIN', exp: 9999999999 })).toString('base64url')}.${A.token.split('.')[2]}`;
  const expired = L.jwt({ sub: A.id, email: A.email, role: 'CUSTOMER', exp: 1000 });
  const jwtTests = await Promise.all([forged, none, tampered, expired].map((t) => call('GET', '/pedidos', { token: t })));
  check('auth', 'JWT falsificado / alg none / payload alterado / vencido → 401', jwtTests.every((r) => r.status === 401), jwtTests.map((r) => r.status));

  const ghost = L.jwt({ sub: L.randomUUID(), email: `${TAG}-noexiste@example.test`, role: 'ADMIN' });
  const ghostRes = await call('GET', '/pedidos', { token: ghost });
  check('auth', 'token válido de un usuario que no existe → 401', ghostRes.status === 401, ghostRes.status);

  const adminOnly = [
    ['GET', '/pedidos'],
    ['PATCH', `/pagos/verificar/${L.randomUUID()}`, { is_approved: true }],
    ['POST', `/pedidos/${L.randomUUID()}/cancelar`, {}],
    ['PATCH', `/pedidos/${L.randomUUID()}/estado`, { status: 'SHIPPED', tracking_number: 'X' }],
    ['PATCH', `/pagos/${L.randomUUID()}/reembolsado`, {}],
    ['POST', '/productos', { name: 'x', price: 1, stock: 1, size: 'M', brand: 'x', gender: 'UNISEX' }],
    ['PATCH', `/productos/${P.slug}`, { price: 0.01 }],
    ['DELETE', `/productos/${P.slug}`],
  ];
  const asCustomer = [];
  for (const [m, path, body] of adminOnly) asCustomer.push((await call(m, path, { token: A.token, body })).status);
  check('auth', 'cliente en endpoints de admin → 403', asCustomer.every((s) => s === 403), asCustomer);
  check('auth', 'el cliente no pudo cambiar el precio', sql(`SELECT price FROM products WHERE id='${P.id}'`) === '30.00', sql(`SELECT price FROM products WHERE id='${P.id}'`));

  // Degradar a un admin: ¿su token sigue siendo admin?
  const DEMOTED = L.makeUser('degradado', 'ADMIN');
  sql(`UPDATE users SET role='CUSTOMER' WHERE id='${DEMOTED.id}'`);
  const demoted = await call('GET', '/pedidos', { token: DEMOTED.token });
  check('auth', 'admin degradado pierde el acceso de inmediato (el rol se lee de la base, no del token)', demoted.status === 403, `status ${demoted.status} (el token dura 1 h)`, 'media');

  // Registro: asignación masiva y correo con mayúsculas
  const regRole = await call('POST', '/autenticacion/registro', { body: { full_name: 'X', email: `${TAG}-rol@example.test`, password: 'Clave12345', role: 'ADMIN' } });
  check('auth', 'registro con role:ADMIN en el body → 400 (no hay asignación masiva)', regRole.status === 400, regRole.status);
  const pw = `Qa${L.randomUUID().slice(0, 8)}1`;
  const r1 = await call('POST', '/autenticacion/registro', { body: { full_name: 'X', email: `${TAG}-case@example.test`, password: pw } });
  const r2 = await call('POST', '/autenticacion/registro', { body: { full_name: 'X', email: `${TAG}-CASE@Example.test`, password: pw } });
  check('auth', 'el mismo correo con mayúsculas no crea una segunda cuenta', r1.status === 201 && r2.status === 409, [r1.status, r2.status], 'media');

  // Bloqueo de cuenta: ¿un tercero puede bloquear a la víctima?
  const VICTIM_EMAIL = `${TAG}-victima@example.test`;
  const vpw = `Qa${L.randomUUID().slice(0, 8)}1`;
  await call('POST', '/autenticacion/registro', { body: { full_name: 'Victima', email: VICTIM_EMAIL, password: vpw } });
  // El atacante y la víctima son clientes distintos (X-Forwarded-For; el backend
  // de desarrollo confía en él desde la red de Docker, como detrás del proxy).
  const attacker = { 'X-Forwarded-For': '203.0.113.66' };
  const owner = { 'X-Forwarded-For': '198.51.100.7' };
  const fails = [];
  for (let i = 0; i < 5; i++) fails.push((await call('POST', '/autenticacion/iniciar-sesion', { body: { email: VICTIM_EMAIL, password: 'incorrecta1' }, headers: attacker })).status);
  const victimLogin = await call('POST', '/autenticacion/iniciar-sesion', { body: { email: VICTIM_EMAIL, password: vpw }, headers: owner });
  check('auth', 'un atacante NO puede bloquear la cuenta de otro con 5 contraseñas malas', victimLogin.status === 200 || victimLogin.status === 201, `intentos ${fails} → login legítimo ${victimLogin.status}: ${victimLogin.data?.message ?? ''}`, 'media');
  const attackerAgain = await call('POST', '/autenticacion/iniciar-sesion', { body: { email: VICTIM_EMAIL, password: vpw }, headers: attacker, retry429: false });
  check('auth', 'la IP del atacante queda frenada para ese correo (429), incluso con la contraseña correcta', attackerAgain.status === 429, `${attackerAgain.status}: ${attackerAgain.data?.message}`);
  const upper = await call('POST', '/autenticacion/iniciar-sesion', { body: { email: VICTIM_EMAIL.toUpperCase(), password: vpw }, headers: owner });
  check('auth', 'login con el correo en mayúsculas funciona', upper.status === 200, upper.status, 'media');

  // H1: dos clientes detrás del proxy no comparten el límite por minuto
  const burstA = [];
  for (let i = 0; i < 101; i++) burstA.push((await call('GET', '/pagos/metodos', { headers: { 'X-Forwarded-For': '192.0.2.10' }, retry429: false })).status);
  const otherClient = await call('GET', '/pagos/metodos', { headers: { 'X-Forwarded-For': '192.0.2.11' }, retry429: false });
  check('escala', 'el límite por minuto es por cliente, no compartido (trust proxy)', burstA.includes(429) && otherClient.status === 200, { clienteA_429: burstA.filter((x) => x === 429).length, clienteB: otherClient.status });

  const unknown = await call('POST', '/autenticacion/iniciar-sesion', { body: { email: `${TAG}-nadie@example.test`, password: 'incorrecta1' } });
  const wrong = await call('POST', '/autenticacion/iniciar-sesion', { body: { email: `${TAG}-case@example.test`, password: 'incorrecta1' } });
  check('auth', 'login no revela si el correo existe (mismo mensaje)', unknown.data?.message === wrong.data?.message, [unknown.data?.message, wrong.data?.message], 'baja');

  // ───────────── 2. Crear pedido ─────────────
  const order = (token, items, extra = {}) => call('POST', '/pedidos', { token, body: { items, shipping_address: addr, ...extra } });

  const tamper = await order(A.token, [{ productId: P.id, quantity: 1, price: 0.01 }], { total_amount: 0.01, shipping_cost: 0 });
  check('pedido', 'precio/total/envío enviados por el cliente → 400 (no se aceptan)', tamper.status === 400, tamper.status);

  const badQty = [];
  for (const q of [0, -1, 1.5, '2', 1e9]) badQty.push((await order(A.token, [{ productId: MULTI.id, quantity: q }])).status);
  check('pedido', 'cantidades 0, -1, 1.5, "2", 1e9 → 400', badQty.every((s) => s === 400), badQty);

  const notUuid = await order(A.token, [{ productId: 'abc', quantity: 1 }]);
  const missing = await order(A.token, [{ productId: L.randomUUID(), quantity: 1 }]);
  check('pedido', 'productId inválido → 400; inexistente → 404', notUuid.status === 400 && missing.status === 404, [notUuid.status, missing.status]);

  const hidden = await order(A.token, [{ productId: HIDDEN.id, quantity: 1 }]);
  check('pedido', 'no se puede comprar un producto desactivado', hidden.status === 404 || hidden.status === 400, `status ${hidden.status}`, 'media');
  if (hidden.status === 201) sql(`DELETE FROM order_items WHERE "orderId"='${hidden.data.id}'; DELETE FROM orders WHERE id='${hidden.data.id}'`);

  const noCoverage = await call('POST', '/pedidos', { token: A.token, body: { items: [{ productId: MULTI.id, quantity: 1 }], shipping_address: { ...addr, province: 'Marte', city: 'Olympus' } } });
  check('pedido', 'dirección sin cobertura → 400', noCoverage.status === 400, noCoverage.status);

  const big = 'A'.repeat(50_000);
  const hugeAddr = await call('POST', '/pedidos', { token: A.token, body: { items: [{ productId: MULTI.id, quantity: 1 }], shipping_address: { ...addr, full_name: big, street_address: big } } });
  check('pedido', 'campos de dirección enormes (50 000 caracteres) → 400', hugeAddr.status === 400, hugeAddr.status, 'media');
  if (hugeAddr.status === 201) sql(`DELETE FROM order_items WHERE "orderId"='${hugeAddr.data.id}'; DELETE FROM orders WHERE id='${hugeAddr.data.id}'`);

  const badPhone = await call('POST', '/pedidos', { token: A.token, body: { items: [{ productId: MULTI.id, quantity: 1 }], shipping_address: { ...addr, phone: 'llámame' } } });
  check('pedido', 'teléfono con letras → 400', badPhone.status === 400, badPhone.status, 'baja');
  if (badPhone.status === 201) sql(`DELETE FROM order_items WHERE "orderId"='${badPhone.data.id}'; DELETE FROM orders WHERE id='${badPhone.data.id}'`);

  const hugeBody = await call('POST', '/pedidos', { token: A.token, raw: JSON.stringify({ items: [], pad: 'x'.repeat(2_000_000) }), headers: { 'Content-Type': 'application/json' } });
  check('pedido', 'body de 2 MB → 413', hugeBody.status === 413, hugeBody.status);

  const tooMany = await order(A.token, Array.from({ length: 51 }, () => ({ productId: MULTI.id, quantity: 1 })));
  const empty = await order(A.token, []);
  check('pedido', '51 ítems o lista vacía → 400', tooMany.status === 400 && empty.status === 400, [tooMany.status, empty.status]);

  const xss = await call('POST', '/pedidos', { token: A.token, body: { items: [{ productId: P.id, quantity: 1 }], shipping_address: { ...addr, full_name: '<img src=x onerror=alert(1)>' } } });
  check('pedido', 'pedido válido → 201 con total calculado en el servidor (30 + 4.50)', xss.status === 201 && Number(xss.data?.total) === 34.5, { status: xss.status, total: xss.data?.total });
  const orderA = xss.data?.id;
  check('pedido', 'crear pedido no descuenta stock', sql(`SELECT stock FROM products WHERE id='${P.id}'`) === '1');

  // ───────────── 3. Acceso a pedidos ajenos (IDOR) ─────────────
  const idor = await Promise.all([
    call('GET', `/pedidos/${orderA}`, { token: B.token }),
    call('POST', `/pagos/subir-comprobante/${orderA}`, { token: B.token, body: { transaction_code: 'ROBO' } }),
    call('POST', `/pagos/deuna/${orderA}`, { token: B.token }),
  ]);
  check('idor', 'otro cliente no puede ver, pagar ni generar cobros del pedido ajeno → 403', idor.every((r) => r.status === 403), idor.map((r) => r.status));
  const mine = await call('GET', '/pedidos/mis-pedidos', { token: B.token });
  check('idor', '"mis pedidos" de B no incluye pedidos de A', Array.isArray(mine.data) && !mine.data.some((o) => o.id === orderA), mine.data?.length);

  const own = await call('GET', `/pedidos/${orderA}`, { token: A.token });
  const leak = JSON.stringify(own.data);
  check('idor', 'el detalle del pedido no expone password_hash, qr_payload ni datos internos', !/password_hash|qr_payload|lockout|failed_login/.test(leak), leak.match(/password_hash|qr_payload|lockout|failed_login/g) ?? 'limpio');

  const badId = await call('GET', '/pedidos/no-es-un-uuid', { token: A.token });
  check('entrada', 'GET /pedidos/<id no UUID> → 400/404, no 500', badId.status === 400 || badId.status === 404, badId.status, 'baja');

  // ───────────── 4. Pago manual ─────────────
  const longRef = await call('POST', `/pagos/subir-comprobante/${orderA}`, { token: A.token, body: { transaction_code: 'X'.repeat(101) } });
  check('pago', 'comprobante de más de 100 caracteres → 400', longRef.status === 400, longRef.status);
  const ref = await call('POST', `/pagos/subir-comprobante/${orderA}`, { token: A.token, body: { transaction_code: 'TX-001' } });
  const refAgain = await call('POST', `/pagos/subir-comprobante/${orderA}`, { token: A.token, body: { transaction_code: 'TX-002' } });
  check('pago', 'registrar comprobante → 201; repetir → 409', ref.status === 201 && refAgain.status === 409, [ref.status, refAgain.status]);
  const payId = sql(`SELECT id FROM payments WHERE "orderId"='${orderA}'`);

  const stringBool = await call('PATCH', `/pagos/verificar/${payId}`, { token: ADMIN.token, body: { is_approved: 'true' } });
  check('pago', 'is_approved como texto "true" → 400 (no se aprueba por error de tipo)', stringBool.status === 400, stringBool.status);
  const approve = await call('PATCH', `/pagos/verificar/${payId}`, { token: ADMIN.token, body: { is_approved: true } });
  check('pago', 'admin aprueba → PAID y la pieza se aparta', approve.data?.outcome === 'PAID' && sql(`SELECT stock FROM products WHERE id='${P.id}'`) === '0', approve.data);

  // ───────────── 5. Webhook de Deuna (proveedor simulado) ─────────────
  const methods = await call('GET', '/pagos/metodos');
  if (methods.data?.deuna_dynamic) {
    const secret = L.env.FAKE_DEUNA_WEBHOOK_SECRET || 'dev-only-fake-deuna-secret';
    const unsigned = await call('POST', '/pagos/deuna/webhook', { raw: JSON.stringify({ reference: 'x', status: 'APPROVED', amount: 1, currency: 'USD' }), headers: { 'Content-Type': 'application/json' } });
    const badSig = await call('POST', '/pagos/deuna/webhook', { raw: JSON.stringify({ reference: 'x', status: 'APPROVED', amount: 1, currency: 'USD' }), headers: { 'Content-Type': 'application/json', 'x-fake-deuna-signature': 'ab'.repeat(32) } });
    check('webhook', 'webhook sin firma o con firma falsa → 401', unsigned.status === 401 && badSig.status === 401, [unsigned.status, badSig.status]);

    // Pedido de B para MULTI con cobro Deuna, y webhook con monto alterado
    const ob = await order(B.token, [{ productId: MULTI.id, quantity: 2 }]);
    const charge = await call('POST', `/pagos/deuna/${ob.data.id}`, { token: B.token });
    const refDeuna = sql(`SELECT external_reference FROM payments WHERE id='${charge.data.payment_id}'`);
    const send = (payload) => {
      const raw = JSON.stringify({ reference: refDeuna, status: 'APPROVED', currency: 'USD', paid_at: null, ...payload });
      return call('POST', '/pagos/deuna/webhook', { raw, headers: { 'Content-Type': 'application/json', 'x-fake-deuna-signature': L.createHmac('sha256', secret).update(raw).digest('hex') } });
    };
    const cheap = await send({ amount: 0.01 });
    check('webhook', 'webhook firmado con monto menor → AMOUNT_MISMATCH, pedido sin pagar', cheap.data?.result === 'AMOUNT_MISMATCH' && sql(`SELECT status FROM orders WHERE id='${ob.data.id}'`) === 'PENDING_PAYMENT', cheap.data);
    const total = Number(sql(`SELECT total_amount FROM orders WHERE id='${ob.data.id}'`));
    const replay = await Promise.all(Array.from({ length: 8 }, () => send({ amount: total })));
    const kinds = replay.map((r) => r.data?.result).sort();
    check('webhook', '8 reenvíos simultáneos del mismo webhook → 1 CONFIRMED y 7 DUPLICATE; stock baja una sola vez',
      kinds.filter((k) => k === 'CONFIRMED').length === 1 && kinds.filter((k) => k === 'DUPLICATE').length === 7 && sql(`SELECT stock FROM products WHERE id='${MULTI.id}'`) === '3',
      { kinds: [...new Set(kinds)], stock: sql(`SELECT stock FROM products WHERE id='${MULTI.id}'`) });

    const simOther = await call('POST', `/pagos/dev/simular-webhook/${charge.data.payment_id}`, { token: A.token, body: {} });
    check('webhook', 'simular el pago de otro cliente → 403/404', simOther.status === 403 || simOther.status === 404, simOther.status);
    const statusOther = await call('GET', `/pagos/${charge.data.payment_id}/estado`, { token: A.token });
    check('idor', 'consultar el estado del pago ajeno → 403', statusOther.status === 403, statusOther.status);
  }

  // ───────────── 6. Catálogo, imágenes y cabeceras ─────────────
  const inj = await Promise.all([
    call('GET', `/productos/${encodeURIComponent("' OR '1'='1")}`),
    call('GET', '/productos?gender=xyz'),
    call('GET', '/productos?gender=UNISEX&page=1&limit=100000'),
    call('GET', '/productos?page=-5&limit=-1'),
  ]);
  check('entrada', 'slug con inyección SQL → 404', inj[0].status === 404, inj[0].status);
  check('entrada', 'filtro gender inválido → 400, no 500', inj[1].status === 400, inj[1].status, 'baja');
  check('entrada', 'limit=100000 se recorta a 100', inj[2].status === 200 && inj[2].data?.limit === 100, inj[2].data?.limit);
  check('entrada', 'page/limit negativos no rompen (200)', inj[3].status === 200, inj[3].status, 'baja');

  const upload = await call('POST', '/imagenes', { token: A.token, raw: new FormData(), headers: {} });
  check('auth', 'cliente no puede subir imágenes → 403', upload.status === 403, upload.status);

  const h = (await call('GET', '/productos')).headers;
  const secHeaders = { hsts: h.get('strict-transport-security'), nosniff: h.get('x-content-type-options'), frame: h.get('x-frame-options'), poweredBy: h.get('x-powered-by') };
  check('cabeceras', 'helmet: HSTS, nosniff, frame-options y sin X-Powered-By', secHeaders.hsts && secHeaders.nosniff === 'nosniff' && secHeaders.frame && !secHeaders.poweredBy, secHeaders);

  const cors = await call('OPTIONS', '/pedidos', { headers: { Origin: 'https://sitio-malicioso.example', 'Access-Control-Request-Method': 'POST' } });
  check('cabeceras', 'CORS rechaza un origen desconocido sin responder 500', cors.headers?.get('access-control-allow-origin') !== 'https://sitio-malicioso.example' && cors.status < 500, `status ${cors.status}, allow-origin: ${cors.headers?.get('access-control-allow-origin')}`, 'alta');

  const swagger = await call('GET', '/docs');
  check('cabeceras', 'Swagger /docs visible (solo debe estarlo fuera de producción)', true, `status ${swagger.status} en desarrollo`, 'info');

  // ───────────── 7. Borrar un producto con pedidos ─────────────
  const del = await call('DELETE', `/productos/${P.slug}`, { token: ADMIN.token });
  const afterDel = await call('GET', `/productos/${P.slug}`);
  check('admin', 'borrar un producto con pedidos lo desactiva (200) sin exponer errores de la base; la ficha da 404',
    del.status === 200 && del.data?.deactivated === true && afterDel.status === 404 && !/constraint|FK_|order_items/.test(JSON.stringify(del.data)),
    { status: del.status, body: del.data, ficha: afterDel.status }, 'media');
  const FREE = L.product('Sin pedidos QA');
  const delFree = await call('DELETE', `/productos/${FREE.slug}`, { token: ADMIN.token });
  check('admin', 'borrar un producto sin pedidos → 204', delFree.status === 204, delFree.status);

  // H13: salud
  const health = await call('GET', '/salud');
  check('cabeceras', 'GET /salud → 200 {status: ok}', health.status === 200 && health.data?.status === 'ok', health.data);

  const left = L.cleanup();
  const failed = L.results.filter((r) => !r.ok);
  console.log(`\n${L.results.length - failed.length}/${L.results.length} OK · restos de prueba: ${left}`);
  process.exitCode = failed.length ? 1 : 0;
  require('node:fs').writeFileSync(require('node:path').join(require('node:os').tmpdir(), 'buuh-qa-security.json'), JSON.stringify(L.results, null, 2));
})().catch((e) => { console.error(e); console.log('limpieza:', L.cleanup()); process.exit(1); });
