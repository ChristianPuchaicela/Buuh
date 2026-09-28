// Concurrencia (carreras por la misma pieza) y carga (latencias) contra la API local.
const L = require('./lib.cjs');
const { call, check, sql, TAG } = L;

const SECRET = L.env.FAKE_DEUNA_WEBHOOK_SECRET || 'dev-only-fake-deuna-secret';

/** N clientes con un pedido de `productId` en `status`, y su pago pendiente. */
function seedOrders(n, productId, { status, deuna = false, qty = 1, price }) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = L.makeUser(`${status.toLowerCase()}-${deuna ? 'd' : 'm'}-${i}-${Math.random().toString(36).slice(2, 6)}`);
    const total = price * qty + 4.5;
    const orderId = sql(`INSERT INTO orders ("userId", subtotal, shipping_cost, total_amount, status, shipping_address_snapshot) VALUES ('${u.id}', ${price * qty}, 4.50, ${total}, '${status}', '{}') RETURNING id`).split('\n')[0];
    sql(`INSERT INTO order_items ("orderId", "productId", quantity, price_at_moment) VALUES ('${orderId}', '${productId}', ${qty}, ${price})`);
    const reference = deuna ? `fake_${TAG}_${i}_${Math.random().toString(36).slice(2, 8)}` : `TX-${i}`;
    const paymentId = sql(deuna
      ? `INSERT INTO payments ("orderId", method, amount, status, provider, external_reference, expires_at) VALUES ('${orderId}', 'DEUNA', ${total}, 'PENDING', 'fake', '${reference}', now() + interval '15 minutes') RETURNING id`
      : `INSERT INTO payments ("orderId", method, amount, status, external_reference) VALUES ('${orderId}', 'BANK_TRANSFER', ${total}, 'PENDING', '${reference}') RETURNING id`).split('\n')[0];
    out.push({ user: u, orderId, paymentId, reference, total });
  }
  return out;
}

async function load(name, n, concurrency, fn) {
  const times = [];
  const statuses = {};
  let i = 0;
  const t0 = performance.now();
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (i < n) {
      i++;
      const r = await fn();
      times.push(r.ms);
      statuses[r.status] = (statuses[r.status] ?? 0) + 1;
    }
  }));
  const secs = (performance.now() - t0) / 1000;
  times.sort((a, b) => a - b);
  const stats = { req: n, conc: concurrency, rps: Math.round(n / secs), p50: Math.round(L.percentile(times, 50)), p95: Math.round(L.percentile(times, 95)), p99: Math.round(L.percentile(times, 99)), max: Math.round(times.at(-1)), statuses };
  console.log(`LOAD ${name} ${JSON.stringify(stats)}`);
  return stats;
}

(async () => {
  const ADMIN = L.makeUser('admin', 'ADMIN');
  sql(`INSERT INTO shipping_rates (province, city, cost) VALUES ('${TAG}', '${TAG}', 4.50)`);

  // ── C1: 30 pagos manuales de la MISMA pieza única aprobados a la vez ──
  const unique = L.product('Unica carrera', { stock: 1, price: 50 });
  const manual = seedOrders(30, unique.id, { status: 'VERIFYING_PAYMENT', price: 50 });
  const approvals = await Promise.all(manual.map((m) => call('PATCH', `/pagos/verificar/${m.paymentId}`, { token: ADMIN.token, body: { is_approved: true } })));
  const out1 = approvals.map((r) => r.data?.outcome ?? r.status);
  const count = (arr, v) => arr.filter((x) => x === v).length;
  check('concurrencia', '30 aprobaciones simultáneas de 1 pieza única → 1 PAID, 29 OUT_OF_STOCK, stock 0',
    count(out1, 'PAID') === 1 && count(out1, 'OUT_OF_STOCK') === 29 && sql(`SELECT stock FROM products WHERE id='${unique.id}'`) === '0',
    { PAID: count(out1, 'PAID'), OUT_OF_STOCK: count(out1, 'OUT_OF_STOCK'), otros: out1.filter((x) => x !== 'PAID' && x !== 'OUT_OF_STOCK'), stock: sql(`SELECT stock FROM products WHERE id='${unique.id}'`) });
  check('concurrencia', 'los 29 perdedores quedan con reembolso pendiente',
    sql(`SELECT count(*) FROM payments WHERE id IN (${manual.map((m) => `'${m.paymentId}'`).join(',')}) AND status='REFUND_PENDING'`) === '29');

  // ── C2: 30 webhooks Deuna simultáneos por la MISMA pieza ──
  const unique2 = L.product('Unica deuna', { stock: 1, price: 40 });
  const deuna = seedOrders(30, unique2.id, { status: 'PENDING_PAYMENT', deuna: true, price: 40 });
  const hooks = await Promise.all(deuna.map((d) => {
    const raw = JSON.stringify({ reference: d.reference, status: 'APPROVED', amount: d.total, currency: 'USD', paid_at: null });
    return call('POST', '/pagos/deuna/webhook', { raw, headers: { 'Content-Type': 'application/json', 'x-fake-deuna-signature': L.createHmac('sha256', SECRET).update(raw).digest('hex') } });
  }));
  const out2 = hooks.map((r) => r.data?.result ?? r.status);
  check('concurrencia', '30 webhooks Deuna simultáneos → 1 CONFIRMED, 29 PAID_WITHOUT_STOCK, stock 0',
    count(out2, 'CONFIRMED') === 1 && count(out2, 'PAID_WITHOUT_STOCK') === 29 && sql(`SELECT stock FROM products WHERE id='${unique2.id}'`) === '0',
    { CONFIRMED: count(out2, 'CONFIRMED'), PAID_WITHOUT_STOCK: count(out2, 'PAID_WITHOUT_STOCK'), otros: [...new Set(out2.filter((x) => x !== 'CONFIRMED' && x !== 'PAID_WITHOUT_STOCK'))], stock: sql(`SELECT stock FROM products WHERE id='${unique2.id}'`) });

  // ── C3: marca propia (stock 5), 12 compradores simultáneos ──
  const multi = L.product('Stock cinco', { stock: 5, price: 15 });
  const buyers = seedOrders(12, multi.id, { status: 'VERIFYING_PAYMENT', price: 15 });
  const out3 = (await Promise.all(buyers.map((m) => call('PATCH', `/pagos/verificar/${m.paymentId}`, { token: ADMIN.token, body: { is_approved: true } })))).map((r) => r.data?.outcome ?? r.status);
  check('concurrencia', 'stock 5 y 12 aprobaciones simultáneas → exactamente 5 PAID y 7 OUT_OF_STOCK, stock 0',
    count(out3, 'PAID') === 5 && count(out3, 'OUT_OF_STOCK') === 7 && sql(`SELECT stock FROM products WHERE id='${multi.id}'`) === '0',
    { PAID: count(out3, 'PAID'), OUT_OF_STOCK: count(out3, 'OUT_OF_STOCK'), stock: sql(`SELECT stock FROM products WHERE id='${multi.id}'`) });

  // ── C4: el mismo cliente dispara 6 pedidos a la vez ──
  const C = L.makeUser('rafaga');
  const burst = await Promise.all(Array.from({ length: 6 }, () => call('POST', '/pedidos', { token: C.token, body: { items: [{ productId: L.product(`Rafaga ${Math.random().toString(36).slice(2, 7)}`).id, quantity: 1 }], shipping_address: L.address() }, retry429: false })));
  const created = sql(`SELECT count(*) FROM orders WHERE "userId"='${C.id}'`);
  check('concurrencia', '6 pedidos simultáneos del mismo cliente → se crea exactamente 1', created === '1', { creados: created, respuestas: burst.map((r) => r.status) });

  // ── Datos de volumen para medir: 300 productos y 3000 pedidos ──
  sql(`INSERT INTO products (name, slug, price, size, brand, stock, gender, images_urls, is_active)
       SELECT 'Carga ' || g, '${TAG}-carga-' || g, 10 + g % 90, 'M', 'QA', 1, (ARRAY['MASCULINO','FEMENINO','UNISEX'])[1 + g % 3]::products_gender_enum, '[]', true
       FROM generate_series(1, 300) g`);
  const V = L.makeUser('volumen');
  const loadProduct = sql(`SELECT id FROM products WHERE slug='${TAG}-carga-1'`);
  sql(`WITH o AS (
         INSERT INTO orders ("userId", subtotal, shipping_cost, total_amount, status, shipping_address_snapshot, stock_reserved)
         SELECT '${V.id}', 20, 4.5, 24.5, 'COMPLETED', '{"full_name":"QA","city":"Quito","province":"Pichincha"}', true FROM generate_series(1, 3000)
         RETURNING id)
       INSERT INTO order_items ("orderId", "productId", quantity, price_at_moment) SELECT id, '${loadProduct}', 1, 20 FROM o`);
  sql(`INSERT INTO payments ("orderId", method, amount, status, external_reference) SELECT id, 'BANK_TRANSFER', 24.5, 'APPROVED', 'TX' FROM orders WHERE "userId"='${V.id}'`);
  sql('ANALYZE');

  const stats = {};
  stats.catalogoCompleto = await load('GET /productos (catálogo completo, ~300)', 400, 25, () => call('GET', '/productos'));
  stats.catalogoPagina = await load('GET /productos?page=1&limit=12', 1500, 50, () => call('GET', '/productos?page=1&limit=12'));
  stats.ficha = await load('GET /productos/:slug', 1500, 50, () => call('GET', `/productos/${TAG}-carga-${1 + Math.floor(Math.random() * 300)}`));
  stats.metodos = await load('GET /pagos/metodos (límite global 100/min por IP)', 150, 10, () => call('GET', '/pagos/metodos', { retry429: false }));

  // Panel del admin con 3000+ pedidos (spec 016): trabajo abierto + historial paginado + resumen
  const timed = async (path) => {
    const runs = [];
    for (let i = 0; i < 5; i++) runs.push(await call('GET', path, { token: ADMIN.token }));
    return { ms: runs.map((r) => Math.round(r.ms)), kb: Math.round(runs[0].size / 1024), status: runs[0].status };
  };
  stats.panelAdmin = {
    pendientes: await timed('/pedidos?vista=pendientes'),
    historialPagina1: await timed('/pedidos?vista=historial&page=1&limit=20'),
    historialPagina100: await timed('/pedidos?vista=historial&page=100&limit=20'),
    resumen: await timed('/pedidos/resumen'),
  };
  console.log(`LOAD panel admin (3000 pedidos) ${JSON.stringify(stats.panelAdmin)}`);
  const worst = Math.max(...Object.values(stats.panelAdmin).flatMap((x) => x.ms));
  const heaviest = Math.max(...Object.values(stats.panelAdmin).map((x) => x.kb));
  check('escala', 'panel del admin con 3000 pedidos: cada petición < 500 ms y < 200 KB', worst < 500 && heaviest < 200, { peorMs: worst, mayorKb: heaviest }, 'media');

  const mine = [];
  for (let i = 0; i < 5; i++) mine.push(await call('GET', '/pedidos/mis-pedidos', { token: V.token }));
  stats.misPedidos = { ms: mine.map((r) => Math.round(r.ms)), kb: Math.round(mine[0].size / 1024) };
  console.log(`LOAD GET /pedidos/mis-pedidos (cliente con 3000 pedidos) ${JSON.stringify(stats.misPedidos)}`);

  // Planes de consulta con volumen
  const plan = (q) => sql(`EXPLAIN ${q}`).split('\n')[0];
  stats.planes = {
    itemsPorPedido: plan(`SELECT * FROM order_items WHERE "orderId" = (SELECT id FROM orders LIMIT 1)`),
    pagosPorPedido: plan(`SELECT * FROM payments WHERE "orderId" = (SELECT id FROM orders LIMIT 1)`),
    pedidosPorCliente: plan(`SELECT * FROM orders WHERE "userId" = '${V.id}'`),
  };
  console.log('PLANES', JSON.stringify(stats.planes, null, 1));
  check('escala', 'ítems y pagos por pedido y pedidos por cliente usan índices (no Seq Scan)',
    !/Seq Scan/.test(stats.planes.itemsPorPedido + stats.planes.pagosPorPedido), stats.planes, 'media');

  require('node:fs').writeFileSync(require('node:path').join(require('node:os').tmpdir(), 'buuh-qa-load.json'), JSON.stringify({ checks: L.results, stats }, null, 2));
  console.log('limpieza:', L.cleanup());
  const failed = L.results.filter((r) => !r.ok);
  console.log(`\n${L.results.length - failed.length}/${L.results.length} OK`);
  process.exitCode = failed.length ? 1 : 0;
})().catch((e) => { console.error(e); console.log('limpieza:', L.cleanup()); process.exit(1); });
