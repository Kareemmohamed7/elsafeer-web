'use strict';
// ============================================================================
// واجهات المتجر العامة / public storefront API
// ----------------------------------------------------------------------------
// كل اللي الزائر (من غير تسجيل دخول) يقدر يعمله: يشوف المنتجات، يطلب،
// يتابع طلبه، يسجل تقييم، ويعمل حساب عميل.
// Everything a visitor can do without a staff login: browse, order, track,
// review, and register as a customer.
// ============================================================================

const { query, one, num } = require('./db');
const { HttpError } = require('./http');
const { str, int, oneOf, phone, bool } = require('./validate');
const catalog = require('./catalog');
const orders = require('./orders');
const auth = require('./auth');
const { normalizeArabic } = require('./search');

// ---------------------------------------------------------------------------
// حماية بسيطة من التكرار / simple rate limiting on the public write endpoints
// بنعد المحاولات في آخر فترة زمنية، ولو زادت بنرفض.
// ---------------------------------------------------------------------------
// failuresOnly: نعد المحاولات الفاشلة بس (زي تسجيل الدخول) عشان الدخول الصح
// مايتحسبش ضد المستخدم.
// failuresOnly: count failed attempts only (used for logins), so a correct
// login never counts against the user.
async function tooManyAttempts({ table, identifier, ip, windowMinutes, max, failuresOnly = false }) {
  const rows = await query(
    `SELECT count(*) AS n FROM login_attempts
      WHERE identifier = $1 AND ip = $2 AND created_at > now() - ($3 || ' minutes')::interval
        AND ($4::boolean IS NOT TRUE OR success = false)`,
    [identifier, ip || '', String(windowMinutes), !!failuresOnly]
  );
  return num(rows[0].n) >= max;
}

async function logAttempt({ identifier, ip, success }) {
  await query(`INSERT INTO login_attempts (identifier, ip, success) VALUES ($1,$2,$3)`, [identifier, ip || '', !!success]);
}

// ---------------------------------------------------------------------------
// GET /api/health — فحص سريع إن السيرفر شغال / quick health check
// ---------------------------------------------------------------------------
async function health() {
  const row = await one('SELECT now() AS now');
  return { status: 200, body: { ok: true, time: row.now } };
}

// ---------------------------------------------------------------------------
// GET /api/catalog — كل بيانات المتجر في طلب واحد
// بيرجع: الأقسام، الفروع، المناطق، المنتجات بمخزون الفرع، إعدادات المتجر.
// ---------------------------------------------------------------------------
async function getCatalog({ url }) {
  const branchParam = url.searchParams.get('branch') || '';
  const q = str(url.searchParams.get('q'), { max: 100 }) || '';
  const cat = str(url.searchParams.get('cat'), { max: 40 }) || '';
  const sort = oneOf(url.searchParams.get('sort') || 'popular', ['popular', 'price-asc', 'price-desc', 'name']) || 'popular';

  const [categories, branches, areas] = await Promise.all([
    catalog.listCategories(), catalog.listBranches(), catalog.listAreas(),
  ]);

  // الفرع المطلوب: بالكود أو بالرقم، ولو مش موجود بناخد أول فرع
  // resolve the requested branch by code or id, default to the first one
  let branch = branches[0] || null;
  if (branchParam) {
    const found = branches.find((b) => String(b.id) === String(branchParam) || b.code === branchParam);
    if (found) branch = found;
  }

  const products = await catalog.listProducts({ branchId: branch ? branch.id : null, q, cat, sort });
  const settings = await catalog.publicSettings();

  return { status: 200, body: { categories, branches, areas, branch, products, settings } };
}

// ---------------------------------------------------------------------------
// GET /api/products/:id — منتج واحد بتفاصيله وتقييماته
// ---------------------------------------------------------------------------
async function getProduct({ params, url }) {
  const branchId = int(url.searchParams.get('branch'), { min: 1 }) || null;
  const product = await catalog.getProduct(params.id, branchId);
  if (!product) throw new HttpError(404, 'not_found', 'المنتج مش موجود');
  return { status: 200, body: { product } };
}

// ---------------------------------------------------------------------------
// POST /api/reviews — عميل يبعت تقييم (بيتنشر بعد موافقة الأدمن)
// ---------------------------------------------------------------------------
async function postReview({ body, session, ip }) {
  const productId = int(body.productId, { required: true, min: 1, field: 'المنتج' });
  const name = str(body.name, { required: true, min: 2, max: 60, field: 'الاسم' });
  const rating = int(body.rating, { required: true, min: 1, max: 5, field: 'التقييم' });
  const text = str(body.body, { max: 1000, field: 'التعليق' });
  const customerPhone = body.phone ? phone(body.phone) : (session && session.actorType === 'customer' ? session.phone : null);

  if (await tooManyAttempts({ identifier: `review:${ip}`, ip, windowMinutes: 60, max: 10 })) {
    throw new HttpError(429, 'rate_limited', 'بعتت تقييمات كتير، جرب بعد شوية');
  }

  const product = await one('SELECT id FROM products WHERE id = $1 AND is_active', [productId]);
  if (!product) throw new HttpError(404, 'not_found', 'المنتج مش موجود');

  await query(
    `INSERT INTO reviews (product_id, customer_id, name, phone, rating, body, status)
     VALUES ($1,$2,$3,$4,$5,$6,'pending')`,
    [productId, session && session.actorType === 'customer' ? session.customerId : null, name, customerPhone, rating, text]
  );
  await logAttempt({ identifier: `review:${ip}`, ip, success: true });

  return { status: 201, body: { ok: true, message: 'شكراً! تقييمك هيظهر بعد المراجعة' } };
}

// ---------------------------------------------------------------------------
// POST /api/orders — إنشاء طلب (ضيف أو عميل مسجل)
// ---------------------------------------------------------------------------
async function postOrder({ body, session, ip }) {
  // حماية من إغراق الطلبات / flood protection
  if (await tooManyAttempts({ identifier: `order:${ip}`, ip, windowMinutes: 10, max: 20 })) {
    throw new HttpError(429, 'rate_limited', 'بعتت طلبات كتير، جرب بعد شوية');
  }

  const customerId = session && session.actorType === 'customer' ? session.customerId : null;
  const result = await orders.createOrder({ ...body, customerId }, { ip });
  await logAttempt({ identifier: `order:${ip}`, ip, success: true });

  return { status: 201, body: { ok: true, order: result } };
}

// ---------------------------------------------------------------------------
// GET /api/track?order=ES-2026-0001&phone=01012345678
// تتبع الطلب لضيف برقم الطلب والموبايل / guest tracking by order number + phone
// ---------------------------------------------------------------------------
async function trackOrder({ url }) {
  const orderNo = str(url.searchParams.get('order'), { required: true, max: 30, field: 'رقم الطلب' });
  const rawPhone = url.searchParams.get('phone');
  const phoneValue = rawPhone ? phone(rawPhone) : null;
  if (!phoneValue) throw new HttpError(400, 'invalid_input', 'الموبايل مطلوب للتتبع');

  const row = await one(
    `SELECT id FROM orders WHERE order_no = $1 AND customer_phone = $2`,
    [orderNo.toUpperCase(), phoneValue]
  );
  if (!row) throw new HttpError(404, 'not_found', 'مفيش طلب بالرقم ده مع الموبايل ده');
  const order = await orders.getOrder(row.id);
  // بنشيل بيانات داخلية مش محتاجها العميل / hide internal fields
  return {
    status: 200,
    body: {
      order: {
        orderNo: order.orderNo, status: order.status, payment: order.payment,
        total: order.total, fee: order.fee, subtotal: order.subtotal, discount: order.discount,
        area: order.area, address: order.address, branch: order.branch, driver: order.driver,
        createdAt: order.createdAt, items: order.items,
        events: order.events.map((e) => ({ to: e.to, type: e.type, at: e.at })),
      },
    },
  };
}

// ---------------------------------------------------------------------------
// حساب العميل / customer account
// ---------------------------------------------------------------------------
async function customerRegister({ body, req, ip }) {
  const phoneValue = phone(body.phone);
  const name = str(body.name, { required: true, min: 2, max: 80, field: 'الاسم' });
  const password = str(body.password, { required: true, min: 8, max: 100, field: 'الباسورد' });

  const existing = await one('SELECT id, password_hash FROM customers WHERE phone = $1', [phoneValue]);
  if (existing && existing.password_hash) {
    throw new HttpError(409, 'exists', 'فيه حساب بالموبايل ده، سجل دخول');
  }

  let customerId;
  if (existing) {
    await query('UPDATE customers SET name_ar = $2, password_hash = $3 WHERE id = $1',
      [existing.id, name, auth.hashPassword(password)]);
    customerId = existing.id;
  } else {
    const rows = await query(
      'INSERT INTO customers (phone, name_ar, password_hash) VALUES ($1,$2,$3) RETURNING id',
      [phoneValue, name, auth.hashPassword(password)]
    );
    customerId = rows[0].id;
  }

  const session = await auth.createSession({
    actorType: 'customer', customerId, ip, userAgent: req.headers['user-agent'], req,
  });
  return { status: 201, body: { ok: true, customer: { id: customerId, name, phone: phoneValue } }, cookies: [session.cookie] };
}

async function customerLogin({ body, req, ip }) {
  const phoneValue = phone(body.phone);
  const password = str(body.password, { required: true, max: 100, field: 'الباسورد' });

  if (await tooManyAttempts({ identifier: `customer:${phoneValue}`, ip, windowMinutes: 15, max: 8 })) {
    throw new HttpError(429, 'rate_limited', 'محاولات كتير غلط، جرب بعد ربع ساعة');
  }

  const customer = await one('SELECT id, name_ar, password_hash, is_active FROM customers WHERE phone = $1', [phoneValue]);
  const ok = customer && customer.password_hash && auth.verifyPassword(password, customer.password_hash);
  await logAttempt({ identifier: `customer:${phoneValue}`, ip, success: !!ok });
  if (!ok || !customer.is_active) throw new HttpError(401, 'bad_credentials', 'الموبايل أو الباسورد غلط');

  await query('UPDATE customers SET last_login_at = now() WHERE id = $1', [customer.id]);
  const session = await auth.createSession({
    actorType: 'customer', customerId: customer.id, ip, userAgent: req.headers['user-agent'], req,
  });
  return {
    status: 200,
    body: { ok: true, customer: { id: customer.id, name: customer.name_ar, phone: phoneValue } },
    cookies: [session.cookie],
  };
}

async function customerMe({ session }) {
  if (!session || session.actorType !== 'customer') return { status: 200, body: { customer: null, orders: [] } };
  const rows = await query(
    `SELECT id, order_no, status, total::float8 AS total, payment_method, created_at
       FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 50`,
    [session.customerId]
  );
  const addresses = await query(
    `SELECT a.id, a.label, a.address_ar, a.area_id, ar.name_ar AS area_name
       FROM addresses a LEFT JOIN areas ar ON ar.id = a.area_id
      WHERE a.customer_id = $1 ORDER BY a.id DESC`,
    [session.customerId]
  );
  return {
    status: 200,
    body: {
      customer: { id: session.customerId, name: session.customerName, phone: session.phone },
      orders: rows.map((r) => ({
        id: r.id, orderNo: r.order_no, status: r.status, total: num(r.total),
        payment: r.payment_method, createdAt: r.created_at,
      })),
      addresses: addresses.map((a) => ({
        id: a.id, label: a.label || '', address: a.address_ar, areaId: a.area_id, area: a.area_name,
      })),
    },
  };
}

// العميل يلغي طلبه قبل ما يخرج مع المندوب / customer cancels before dispatch
async function customerCancelOrder({ params, session, ip }) {
  auth.requireCustomer(session);
  const row = await one('SELECT id, status, customer_id FROM orders WHERE id = $1', [params.id]);
  if (!row) throw new HttpError(404, 'not_found', 'الطلب مش موجود');
  if (row.customer_id !== session.customerId) throw new HttpError(403, 'forbidden', 'الطلب ده مش بتاعك');
  if (!orders.CUSTOMER_CANCELLABLE.includes(row.status)) {
    throw new HttpError(409, 'cannot_cancel', 'مينفعش تلغي الطلب بعد ما خرج مع المندوب، كلم المحل');
  }
  const result = await orders.setOrderStatus({
    orderId: row.id, toStatus: 'cancelled', session, note: 'إلغاء من العميل', ip,
  });
  return { status: 200, body: { ok: true, ...result } };
}

async function customerAddAddress({ body, session }) {
  auth.requireCustomer(session);
  const address = str(body.address, { required: true, min: 5, max: 300, field: 'العنوان' });
  const areaId = int(body.areaId, { min: 1, field: 'المنطقة' });
  const label = str(body.label, { max: 40, field: 'الاسم' });
  const rows = await query(
    `INSERT INTO addresses (customer_id, label, area_id, address_ar) VALUES ($1,$2,$3,$4) RETURNING id`,
    [session.customerId, label, areaId, address]
  );
  return { status: 201, body: { ok: true, id: rows[0].id } };
}

async function customerDeleteAddress({ params, session }) {
  auth.requireCustomer(session);
  await query('DELETE FROM addresses WHERE id = $1 AND customer_id = $2', [params.id, session.customerId]);
  return { status: 200, body: { ok: true } };
}

module.exports = {
  health, getCatalog, getProduct, postReview, postOrder, trackOrder,
  customerRegister, customerLogin, customerMe, customerCancelOrder,
  customerAddAddress, customerDeleteAddress,
  tooManyAttempts, logAttempt,
};
