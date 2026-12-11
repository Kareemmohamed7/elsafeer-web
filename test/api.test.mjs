// ============================================================================
// اختبارات الـAPI / API tests
// ----------------------------------------------------------------------------
// بتشتغل على قاعدة بيانات محلية مؤقتة (PGlite) بنفس كود السيرفر الحقيقي.
// الاختبارات بتغطي: الكتالوج، الطلبات، خصم المخزون عند التأكيد بس، الإلغاء
// وإرجاع المخزون، قفل الطلب بعد المندوب، الدخول (و2FA للأدمن)، الصلاحيات،
// البحث العربي، التقييمات، وتصدير/استيراد CSV.
// Runs against a temporary local Postgres (PGlite) with the real handler code.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const require = createRequire(import.meta.url);
const root = path.resolve(new URL('..', import.meta.url).pathname);
const dbDir = `/tmp/elsafeer-test-${process.pid}`;
fs.rmSync(dbDir, { recursive: true, force: true });

process.env.PGLITE_DIR = dbDir;
process.env.APP_SECRET = 'test-secret-value-0123456789abcdef';
process.env.OWNER_USERNAME = 'kareem';
process.env.OWNER_PASSWORD = 'OwnerPass12345!';
process.env.ALLOW_INSECURE_COOKIES = '1';

const { seed } = await import(path.join(root, 'scripts/seed.mjs'));
const handler = require(path.join(root, 'api/[...path].js'));
const auth = require(path.join(root, 'api/_lib/auth.js'));
const db = require(path.join(root, 'api/_lib/db.js'));

await seed();

// أداة نداء الـAPI / call the handler with a fake request and response
async function call(method, pathname, { body, cookie, headers = {}, rawBody } = {}) {
  const payload = rawBody !== undefined ? rawBody : (body === undefined ? undefined : JSON.stringify(body));
  const req = new Readable({ read() {} });
  req.method = method;
  req.url = `/api/${pathname}`;
  req.headers = {
    host: 'localhost:5173',
    'content-type': rawBody !== undefined ? 'text/csv; charset=utf-8' : 'application/json',
    ...(cookie ? { cookie } : {}),
    ...headers,
  };
  req.socket = { remoteAddress: '127.0.0.1' };
  if (payload !== undefined) req.push(payload);
  req.push(null);

  const res = {
    statusCode: 200,
    headers: {},
    body: '',
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    end(chunk) { if (chunk) this.body += chunk; this.finished = true; },
  };
  await handler(req, res);
  let json = null;
  try { json = JSON.parse(res.body); } catch (_) { json = null; }
  const setCookie = res.headers['set-cookie'];
  return {
    status: res.statusCode,
    json,
    text: res.body,
    cookie: setCookie ? String(setCookie).split(';')[0] : null,
    headers: res.headers,
  };
}

// كود TOTP للحظة الحالية / current TOTP code for a secret
function totpNow(secret) {
  const counter = Math.floor(Date.now() / 1000 / 30);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secret.replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter % 0x100000000, 4);
  const hmac = crypto.createHmac('sha1', Buffer.from(bytes)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

// تسجيل دخول المالك / owner login: الباسورد بس، من غير خطوة 2FA
async function ownerLogin() {
  const login = await call('POST', 'admin/login', { body: { username: 'kareem', password: 'OwnerPass12345!' } });
  assert.equal(login.status, 200, login.text);
  assert.equal(login.json.ok, true, login.text);
  assert.ok(login.cookie, 'الدخول لازم يرجّع كوكي جلسة / login should return a session cookie');
  return login.cookie;
}

// ---------------------------------------------------------------------------
test('health and catalog load', async () => {
  const health = await call('GET', 'health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);

  const catalog = await call('GET', 'catalog');
  assert.equal(catalog.status, 200);
  assert.equal(catalog.json.products.length, 42);
  assert.equal(catalog.json.areas.length, 6);
  assert.ok(catalog.json.products[0].variants[0].id > 0);
  assert.ok(catalog.json.products[0].stock >= 0);
});

test('Arabic search ignores hamza and diacritics', async () => {
  const plain = await call('GET', 'catalog?q=اريال');
  assert.ok(plain.json.products.length >= 1, 'search without hamza should find أريال');
  const withHamza = await call('GET', 'catalog?q=أريال');
  assert.equal(plain.json.products.length, withHamza.json.products.length);
});

test('search input cannot break the query (SQL injection attempt)', async () => {
  const attack = await call('GET', `catalog?q=${encodeURIComponent("' OR 1=1; DROP TABLE products; --")}`);
  assert.equal(attack.status, 200);
  assert.equal(attack.json.products.length, 0);
  const still = await call('GET', 'catalog');
  assert.equal(still.json.products.length, 42);
});

test('place a cash order: stock is NOT deducted yet', async () => {
  const catalog = await call('GET', 'catalog');
  const product = catalog.json.products.find((p) => p.stock > 3);
  const areaId = catalog.json.areas[0].id;
  const before = product.stock;

  const created = await call('POST', 'orders', {
    body: {
      items: [{ variantId: product.variants[0].id, qty: 2 }],
      name: 'عميل تجريبي',
      phone: '01012345678',
      areaId,
      address: 'شارع الاختبار 12، الدور 3',
      paymentMethod: 'cash',
    },
  });
  assert.equal(created.status, 201, created.text);
  assert.match(created.json.order.order_no, /^ES-\d{4}-\d{4}$/);
  assert.equal(created.json.order.status, 'pending');

  const after = await call('GET', 'catalog');
  const sameProduct = after.json.products.find((p) => p.id === product.id);
  assert.equal(sameProduct.stock, before, 'stock must stay the same until staff confirms');
});

test('owner login needs the password only, no 2FA step', async () => {
  const cookie = await ownerLogin();
  const me = await call('GET', 'admin/me', { cookie });
  assert.equal(me.status, 200);
  assert.equal(me.json.user.username, 'kareem');
});

test('an admin account still has to set up 2FA before using the panel', async () => {
  const cookie = await ownerLogin();
  const created = await call('POST', 'admin/users', {
    cookie, body: { username: 'staffer', name: 'موظف تجربة', role: 'admin', password: 'StaffPass12345!' },
  });
  assert.equal(created.status, 201, created.text);

  // أول دخول: الباسورد صح، والرد بيطلب تفعيل 2FA
  const first = await call('POST', 'admin/login', { body: { username: 'staffer', password: 'StaffPass12345!' } });
  assert.equal(first.status, 200, first.text);
  assert.equal(first.json.needTotpSetup, true, first.text);

  // واللوحة مقفولة لحد ما يفعّلها
  const blocked = await call('GET', 'admin/orders', { cookie: first.cookie });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.json.error, 'totp_setup_required');

  // التفعيل بكود صحيح بيفتح اللوحة
  const setup = await call('POST', 'admin/2fa/setup', { cookie: first.cookie, body: {} });
  assert.equal(setup.status, 200, setup.text);
  const enabled = await call('POST', 'admin/2fa/enable', {
    cookie: first.cookie, body: { code: totpNow(setup.json.secret) },
  });
  assert.equal(enabled.status, 200, enabled.text);
  const open = await call('GET', 'admin/orders', { cookie: first.cookie });
  assert.equal(open.status, 200, open.text);
});

test('admin routes are closed without a session', async () => {
  const res = await call('GET', 'admin/orders');
  assert.equal(res.status, 401);
});

test('writes from another origin are rejected (CSRF guard)', async () => {
  const res = await call('POST', 'orders', {
    headers: { origin: 'https://evil.example' },
    body: { items: [], name: 'x', phone: '01012345678', areaId: 1, address: 'test address', paymentMethod: 'cash' },
  });
  assert.equal(res.status, 403);
});

test('confirming an order deducts stock exactly once', async () => {
  const cookie = await ownerLogin();
  const catalog = await call('GET', 'catalog');
  const product = catalog.json.products.find((p) => p.stock > 5);
  const areaId = catalog.json.areas[0].id;
  const branchId = catalog.json.areas[0].branch_id;

  const created = await call('POST', 'orders', {
    body: {
      items: [{ variantId: product.variants[0].id, qty: 2 }],
      name: 'عميل تأكيد', phone: '01011112222', areaId,
      address: 'عنوان طويل للتأكيد', paymentMethod: 'cash',
    },
  });
  const orderId = created.json.order.id;

  const confirm = await call('PATCH', `admin/orders/${orderId}`, { cookie, body: { status: 'confirmed' } });
  assert.equal(confirm.status, 200, confirm.text);

  const row = await db.one('SELECT qty FROM stock WHERE variant_id = $1 AND branch_id = $2',
    [product.variants[0].id, branchId]);
  assert.equal(Number(row.qty), product.stock - 2);

  // محاولة تأكيد تاني مش بتخصم تاني / a second confirmation does not deduct again
  await call('PATCH', `admin/orders/${orderId}`, { cookie, body: { status: 'confirmed' } });
  const rowAgain = await db.one('SELECT qty FROM stock WHERE variant_id = $1 AND branch_id = $2',
    [product.variants[0].id, branchId]);
  assert.equal(Number(rowAgain.qty), product.stock - 2, 'stock must not be deducted twice');
});

test('order locks once it leaves with a driver, and cancelling restores stock', async () => {
  const cookie = await ownerLogin();
  const catalog = await call('GET', 'catalog');
  const product = catalog.json.products.find((p) => p.stock > 5);
  const areaId = catalog.json.areas[0].id;
  const branchId = catalog.json.areas[0].branch_id;
  const drivers = await call('GET', 'admin/drivers', { cookie });
  const driverId = drivers.json.drivers[0].id;

  const created = await call('POST', 'orders', {
    body: {
      items: [{ variantId: product.variants[0].id, qty: 3 }],
      name: 'عميل مندوب', phone: '01022223333', areaId,
      address: 'عنوان تجربة المندوب', paymentMethod: 'cash',
    },
  });
  const orderId = created.json.order.id;

  await call('PATCH', `admin/orders/${orderId}`, { cookie, body: { status: 'confirmed' } });
  await call('PATCH', `admin/orders/${orderId}`, { cookie, body: { status: 'preparing' } });

  // من غير مندوب مينفعش يخرج / cannot dispatch without a driver
  const noDriver = await call('PATCH', `admin/orders/${orderId}`, { cookie, body: { status: 'out_for_delivery' } });
  assert.equal(noDriver.status, 400);

  const dispatch = await call('PATCH', `admin/orders/${orderId}`, {
    cookie, body: { status: 'out_for_delivery', driverId },
  });
  assert.equal(dispatch.status, 200, dispatch.text);

  // بعد الخروج مع المندوب: التعديل والإلغاء ممنوعين
  const edit = await call('PATCH', `admin/orders/${orderId}`, {
    cookie, body: { items: [{ variantId: product.variants[0].id, qty: 1 }] },
  });
  assert.equal(edit.status, 409);

  const cancel = await call('PATCH', `admin/orders/${orderId}`, { cookie, body: { status: 'cancelled' } });
  assert.equal(cancel.status, 409);

  // طلب تاني: تأكيد ثم إلغاء قبل المندوب يرجّع المخزون
  const second = await call('POST', 'orders', {
    body: {
      items: [{ variantId: product.variants[0].id, qty: 2 }],
      name: 'عميل إلغاء', phone: '01033334444', areaId,
      address: 'عنوان تجربة الإلغاء', paymentMethod: 'cash',
    },
  });
  const secondId = second.json.order.id;
  const beforeCancel = await db.one('SELECT qty FROM stock WHERE variant_id = $1 AND branch_id = $2',
    [product.variants[0].id, branchId]);
  await call('PATCH', `admin/orders/${secondId}`, { cookie, body: { status: 'confirmed' } });
  const afterConfirm = await db.one('SELECT qty FROM stock WHERE variant_id = $1 AND branch_id = $2',
    [product.variants[0].id, branchId]);
  assert.equal(Number(afterConfirm.qty), Number(beforeCancel.qty) - 2);
  const cancelled = await call('PATCH', `admin/orders/${secondId}`, { cookie, body: { status: 'cancelled' } });
  assert.equal(cancelled.status, 200, cancelled.text);
  const afterCancel = await db.one('SELECT qty FROM stock WHERE variant_id = $1 AND branch_id = $2',
    [product.variants[0].id, branchId]);
  assert.equal(Number(afterCancel.qty), Number(beforeCancel.qty), 'cancel restores the stock');
});

test('customer account: register, order, cancel before dispatch', async () => {
  const register = await call('POST', 'customer/register', {
    body: { name: 'عميل حساب', phone: '01055556666', password: 'CustomerPass123!' },
  });
  assert.equal(register.status, 201, register.text);
  const cookie = register.cookie;

  const catalog = await call('GET', 'catalog');
  const product = catalog.json.products.find((p) => p.stock > 2);
  const created = await call('POST', 'orders', {
    cookie,
    body: {
      items: [{ variantId: product.variants[0].id, qty: 1 }],
      name: 'عميل حساب', phone: '01055556666', areaId: catalog.json.areas[0].id,
      address: 'عنوان العميل المسجل', paymentMethod: 'cash',
    },
  });
  assert.equal(created.status, 201, created.text);

  const me = await call('GET', 'customer/me', { cookie });
  assert.equal(me.json.orders.length, 1);

  const cancel = await call('POST', `customer/orders/${created.json.order.id}/cancel`, { cookie, body: {} });
  assert.equal(cancel.status, 200, cancel.text);

  const badLogin = await call('POST', 'customer/login', {
    body: { phone: '01055556666', password: 'wrong-password' },
  });
  assert.equal(badLogin.status, 401);
});

test('tracking needs the right order number and phone', async () => {
  const catalog = await call('GET', 'catalog');
  const created = await call('POST', 'orders', {
    body: {
      items: [{ variantId: catalog.json.products[0].variants[0].id, qty: 1 }],
      name: 'عميل تتبع', phone: '01077778888', areaId: catalog.json.areas[0].id,
      address: 'عنوان التتبع', paymentMethod: 'cash',
    },
  });
  const orderNo = created.json.order.order_no;

  const good = await call('GET', `track?order=${orderNo}&phone=01077778888`);
  assert.equal(good.status, 200);
  assert.equal(good.json.order.orderNo, orderNo);

  const wrongPhone = await call('GET', `track?order=${orderNo}&phone=01099999999`);
  assert.equal(wrongPhone.status, 404);
});

test('reviews stay hidden until an admin approves them', async () => {
  const cookie = await ownerLogin();
  const catalog = await call('GET', 'catalog');
  const productId = catalog.json.products[0].id;

  const sent = await call('POST', 'reviews', {
    body: { productId, name: 'عميل تقييم', rating: 5, body: 'منتج ممتاز' },
  });
  assert.equal(sent.status, 201, sent.text);

  const pending = await call('GET', `products/${productId}`);
  assert.equal(pending.json.product.reviews.length, 0);

  const list = await call('GET', 'admin/reviews?status=pending', { cookie });
  assert.ok(list.json.reviews.length >= 1);
  const reviewId = list.json.reviews[0].id;

  const approve = await call('PATCH', `admin/reviews/${reviewId}`, { cookie, body: { status: 'approved' } });
  assert.equal(approve.status, 200);

  const after = await call('GET', `products/${productId}`);
  assert.ok(after.json.product.reviews.length >= 1);
});

test('an order larger than the stock is refused', async () => {
  const catalog = await call('GET', 'catalog');
  const product = catalog.json.products.find((p) => p.stock > 0);
  const created = await call('POST', 'orders', {
    body: {
      items: [{ variantId: product.variants[0].id, qty: product.stock + 50 }],
      name: 'عميل كمية كبيرة', phone: '01088889999', areaId: catalog.json.areas[0].id,
      address: 'عنوان كمية كبيرة', paymentMethod: 'cash',
    },
  });
  assert.equal(created.status, 409, 'order larger than stock is refused');
});

test('CSV export and import round-trip', async () => {
  const cookie = await ownerLogin();
  const exported = await call('GET', 'admin/export/products.csv', { cookie });
  assert.equal(exported.status, 200);
  assert.ok(exported.text.includes('name,brand,category'));
  assert.ok(exported.text.includes('stock_shibin'));

  const csv = '\uFEFFname,brand,category,size,sku,barcode,price,old_price,stock_shibin,stock_menouf,reorder_level\n'
    + 'منتج استيراد,براند,home,1 لتر,IMP-001,6229999999999,99,,5,3,2\n';
  const imported = await call('POST', 'admin/import/products', { cookie, rawBody: csv });
  assert.equal(imported.status, 200, imported.text);
  assert.equal(imported.json.created, 1);

  const catalog = await call('GET', 'catalog?q=استيراد');
  assert.equal(catalog.json.products.length, 1);
  assert.equal(catalog.json.products[0].price, 99);
});

test('admin adds a product with opening stock, and deletes it', async () => {
  const cookie = await ownerLogin();
  const catalog = await call('GET', 'catalog');
  const branches = catalog.json.branches;

  const created = await call('POST', 'admin/products', {
    cookie,
    body: {
      name: 'منتج تجربة الإضافة',
      brand: 'براند تجربة',
      categoryId: 'home',
      variants: [{
        size: '1 لتر',
        barcode: '6229000000011',
        price: 77,
        stock: branches.map((b) => ({ branchId: b.id, qty: 5 })),
      }],
    },
  });
  assert.equal(created.status, 201, created.text);

  // بيظهر في المتجر بمخزون الفرع الافتتاحي / shows in the shop with its opening stock
  const found = await call('GET', 'catalog?q=منتج تجربة الإضافة');
  assert.equal(found.json.products.length, 1, found.text);
  assert.equal(found.json.products[0].price, 77);
  assert.equal(found.json.products[0].stock, 5);

  // الحذف النهائي / hard delete
  const removed = await call('DELETE', `admin/products/${created.json.id}`, { cookie });
  assert.equal(removed.status, 200, removed.text);
  assert.equal(removed.json.deleted, true);
  const after = await call('GET', 'catalog?q=منتج تجربة الإضافة');
  assert.equal(after.json.products.length, 0);

  const again = await call('DELETE', `admin/products/${created.json.id}`, { cookie });
  assert.equal(again.status, 404);
});

test('a product that is on an order is hidden instead of deleted', async () => {
  const cookie = await ownerLogin();
  const catalog = await call('GET', 'catalog');
  const created = await call('POST', 'admin/products', {
    cookie,
    body: {
      name: 'منتج عليه طلب',
      brand: 'تجربة',
      categoryId: 'home',
      variants: [{
        size: '1 قطعة', barcode: '6229000000022', price: 50,
        stock: [{ branchId: catalog.json.branches[0].id, qty: 3 }],
      }],
    },
  });
  assert.equal(created.status, 201, created.text);

  const withProduct = await call('GET', 'catalog?q=منتج عليه طلب');
  const variantId = withProduct.json.products[0].variants[0].id;
  const order = await call('POST', 'orders', {
    body: {
      items: [{ variantId, qty: 1 }],
      name: 'عميل تجربة الحذف',
      phone: '01099998888',
      areaId: catalog.json.areas[0].id,
      address: 'عنوان تجربة الحذف 5',
      paymentMethod: 'cash',
    },
  });
  assert.equal(order.status, 201, order.text);

  const removed = await call('DELETE', `admin/products/${created.json.id}`, { cookie });
  assert.equal(removed.status, 200, removed.text);
  assert.equal(removed.json.deleted, false);
  assert.equal(removed.json.deactivated, true);

  // اختفى من المتجر، والطلب لسه زي ما هو / gone from the shop, the order stays
  const after = await call('GET', 'catalog?q=منتج عليه طلب');
  assert.equal(after.json.products.length, 0);
  const orders = await call('GET', 'admin/orders?limit=5', { cookie });
  assert.equal(orders.status, 200);
});

test('invoice prints in A4 and thermal formats', async () => {
  const cookie = await ownerLogin();
  const orders = await call('GET', 'admin/orders?limit=1', { cookie });
  const orderId = orders.json.orders[0].id;
  const a4 = await call('GET', `admin/orders/${orderId}/invoice?format=a4`, { cookie });
  assert.equal(a4.status, 200);
  assert.ok(a4.text.includes('فاتورة'));
  const thermal = await call('GET', `admin/orders/${orderId}/invoice?format=thermal`, { cookie });
  assert.ok(thermal.text.includes('80mm'));
});

test('login attempts are rate limited', async () => {
  for (let i = 0; i < 12; i += 1) {
    await call('POST', 'admin/login', { body: { username: 'kareem', password: 'wrong-password' } });
  }
  const blocked = await call('POST', 'admin/login', { body: { username: 'kareem', password: 'OwnerPass12345!' } });
  assert.equal(blocked.status, 429);
});
