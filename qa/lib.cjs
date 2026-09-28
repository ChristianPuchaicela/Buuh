// Utilidades compartidas por las pruebas de QA (seguridad, funcionales, carga).
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { createHmac, randomUUID } = require('node:crypto');

const API = process.env.QA_API || 'http://localhost:3000';
const ROOT = require('node:path').resolve(__dirname, '..');
const TAG = `qa-${Date.now()}`;

const sql = (q) =>
  execFileSync('docker', ['exec', 'buuh_postgres', 'psql', '-U', 'postgres', '-d', 'buuh_db', '-tAc', q], { encoding: 'utf8' }).trim();
const sqlRows = (q) => sql(q).split('\n').filter(Boolean).map((l) => l.split('|'));

const env = Object.fromEntries(
  readFileSync(`${ROOT}/buuh-backend/.env`, 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);

const b64u = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
function jwt(payload, secret = env.JWT_SECRET, header = { alg: 'HS256', typ: 'JWT' }) {
  const now = Math.floor(Date.now() / 1000);
  const body = { iat: now, exp: now + 3600, ...payload };
  const unsigned = `${b64u(header)}.${b64u(body)}`;
  if (header.alg === 'none') return `${unsigned}.`;
  return `${unsigned}.${createHmac('sha256', secret).update(unsigned).digest('base64url')}`;
}

/** Usuario de prueba creado por SQL + token firmado con el secreto local (evita el límite de login). */
function makeUser(key, role = 'CUSTOMER') {
  const email = `${TAG}-${key}@example.test`;
  const id = sql(`INSERT INTO users (email, password_hash, full_name, role) VALUES ('${email}', 'x', 'QA ${key}', '${role}') RETURNING id`).split('\n')[0];
  return { id, email, token: jwt({ sub: id, email, role }) };
}

async function call(method, path, { token, body, headers = {}, raw, retry429 = true } = {}) {
  let networkRetries = 1;
  for (;;) {
    const t0 = performance.now();
    let res;
    try {
      res = await fetch(API + path, {
        method,
        headers: { ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
        body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
      });
    } catch (e) {
      // Conexión keep-alive que el servidor ya cerró (tras >5 s sin tráfico):
      // la petición no llegó a enviarse, así que se reintenta una vez.
      if (networkRetries-- > 0) continue;
      return { status: 0, data: null, ms: performance.now() - t0, error: `${e.message} ${e.cause?.code ?? ''}` };
    }
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch {}
    const ms = performance.now() - t0;
    if (res.status === 429 && retry429) { await new Promise((r) => setTimeout(r, 61_000)); continue; }
    return { status: res.status, data, headers: res.headers, ms, size: text.length };
  }
}

const results = [];
function check(area, name, ok, detail, severity = 'alta') {
  results.push({ area, name, ok: !!ok, detail, severity });
  console.log(`${ok ? 'OK  ' : 'FAIL'} [${area}] ${name}  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`.slice(0, 400));
}

function cleanup() {
  const users = `SELECT id FROM users WHERE email LIKE '${TAG}-%'`;
  const orders = `SELECT id FROM orders WHERE "userId" IN (${users})`;
  sql(`DELETE FROM payment_events WHERE "paymentId" IN (SELECT id FROM payments WHERE "orderId" IN (${orders}))`);
  sql(`DELETE FROM payments WHERE "orderId" IN (${orders})`);
  sql(`DELETE FROM order_items WHERE "orderId" IN (${orders})`);
  sql(`DELETE FROM orders WHERE id IN (${orders})`);
  sql(`DELETE FROM audit_logs WHERE user_id IN (SELECT id::text FROM users WHERE email LIKE '${TAG}-%')`);
  sql(`DELETE FROM wishlist_items WHERE "userId" IN (${users})`);
  sql(`DELETE FROM users WHERE email LIKE '${TAG}-%' OR email ILIKE '${TAG}-%'`);
  sql(`DELETE FROM product_images WHERE "productId" IN (SELECT id FROM products WHERE slug LIKE '${TAG}-%')`);
  sql(`DELETE FROM products WHERE slug LIKE '${TAG}-%'`);
  sql(`DELETE FROM shipping_rates WHERE province = '${TAG}'`);
  return sql(`SELECT (SELECT count(*) FROM users WHERE email ILIKE '${TAG}-%') + (SELECT count(*) FROM products WHERE slug LIKE '${TAG}-%')`);
}

function product(name, { stock = 1, price = 20, active = true } = {}) {
  const slug = `${TAG}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const id = sql(`INSERT INTO products (name, slug, price, size, brand, stock, gender, images_urls, is_active) VALUES ('${name}', '${slug}', ${price}, 'M', 'QA', ${stock}, 'UNISEX', '[]', ${active}) RETURNING id`).split('\n')[0];
  return { id, slug };
}

const address = () => ({ full_name: 'QA Buyer', email: 'qa@example.test', phone: '0999999999', street_address: 'Calle QA 1', province: TAG, city: TAG });

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

module.exports = { API, TAG, sql, sqlRows, env, jwt, makeUser, call, results, check, cleanup, product, address, percentile, randomUUID, createHmac };
