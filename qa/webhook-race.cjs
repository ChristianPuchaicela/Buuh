// Reproduce la carrera de webhooks Deuna y muestra el error exacto de cada petición.
const L = require('./lib.cjs');
const { sql, TAG } = L;
const SECRET = L.env.FAKE_DEUNA_WEBHOOK_SECRET || 'dev-only-fake-deuna-secret';
const N = Number(process.argv[2] || 30);

(async () => {
  const prod = L.product('Webhook race', { stock: 1, price: 40 });
  const hooks = [];
  for (let i = 0; i < N; i++) {
    const u = L.makeUser(`wh-${i}`);
    const orderId = sql(`INSERT INTO orders ("userId", subtotal, shipping_cost, total_amount, status, shipping_address_snapshot) VALUES ('${u.id}', 40, 4.5, 44.5, 'PENDING_PAYMENT', '{}') RETURNING id`).split('\n')[0];
    sql(`INSERT INTO order_items ("orderId", "productId", quantity, price_at_moment) VALUES ('${orderId}', '${prod.id}', 1, 40)`);
    const reference = `fake_${TAG}_${i}`;
    sql(`INSERT INTO payments ("orderId", method, amount, status, provider, external_reference, expires_at) VALUES ('${orderId}', 'DEUNA', 44.5, 'PENDING', 'fake', '${reference}', now() + interval '15 minutes')`);
    hooks.push(reference);
  }
  const t0 = performance.now();
  const res = await Promise.all(hooks.map(async (reference) => {
    const raw = JSON.stringify({ reference, status: 'APPROVED', amount: 44.5, currency: 'USD', paid_at: null });
    const s = performance.now();
    try {
      const r = await fetch(L.API + '/pagos/deuna/webhook', { method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', 'x-fake-deuna-signature': L.createHmac('sha256', SECRET).update(raw).digest('hex') } });
      const body = await r.text();
      return { status: r.status, ms: Math.round(performance.now() - s), body: body.slice(0, 120) };
    } catch (e) {
      return { status: 0, ms: Math.round(performance.now() - s), error: `${e.message} ${e.cause?.code ?? ''} ${e.cause?.message ?? ''}` };
    }
  }));
  const summary = {};
  for (const r of res) { const k = r.status === 200 ? JSON.parse(r.body).result : `${r.status} ${r.error ?? r.body}`; summary[k] = (summary[k] ?? 0) + 1; }
  console.log(JSON.stringify(summary, null, 1));
  console.log('tiempos ms:', res.map((r) => r.ms).sort((a, b) => a - b).join(','), '· total', Math.round(performance.now() - t0));
  console.log('stock final', sql(`SELECT stock FROM products WHERE id='${prod.id}'`), '· eventos', sql(`SELECT type || ':' || count(*) FROM payment_events WHERE provider_reference LIKE 'fake_${TAG}%' GROUP BY type`).replace(/\n/g, ' '));
  sql(`DELETE FROM payment_events WHERE provider_reference LIKE 'fake_${TAG}%'`);
  console.log('limpieza', L.cleanup());
})().catch((e) => { console.error(e); console.log('limpieza', L.cleanup()); });
