'use strict';
// ============================================================================
// لوحة التحكم / admin API
// ----------------------------------------------------------------------------
// كل المسارات هنا محمية: لازم جلسة موظف، وبعضها للمالك أو الأدمن بس.
// Every route here needs a staff session; some need the owner or admin role.
// ============================================================================

const crypto = require('crypto');
const { query, one, withTransaction, num } = require('./db');
const { HttpError } = require('./http');
const { str, int, money, oneOf, phone, barcode, bool, slug, fail } = require('./validate');
const orders = require('./orders');
const catalog = require('./catalog');
const auth = require('./auth');
const { invoiceHtml } = require('./invoice');
const { parseCsv, toCsv } = require('./csv');
const { normalizeArabic } = require('./search');
const { tooManyAttempts, logAttempt } = require('./routes-public');

// ---------------------------------------------------------------------------
// توكن مؤقت بين خطوة الباسورد وخطوة كود الـ2FA
// a short-lived signed ticket between the password step and the 2FA step
// ---------------------------------------------------------------------------
function signChallenge(userId, minutes = 10) {
  const exp = Date.now() + minutes * 60000;
  const payload = `${userId}.${exp}`;
  const sig = crypto.createHmac('sha256', process.env.APP_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function readChallenge(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new HttpError(401, 'bad_challenge', 'الجلسة انتهت، سجل دخول تاني');
  const [userId, exp, sig] = parts;
  const expected = crypto.createHmac('sha256', process.env.APP_SECRET).update(`${userId}.${exp}`).digest('base64url');
  const ok = sig.length === expected.length
    && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) throw new HttpError(401, 'bad_challenge', 'الجلسة انتهت، سجل دخول تاني');
  if (Number(exp) < Date.now()) throw new HttpError(401, 'expired_challenge', 'انتهت مهلة الكود، سجل دخول تاني');
  return Number(userId);
}

// ---------------------------------------------------------------------------
// تسجيل الدخول / staff login
// ---------------------------------------------------------------------------
async function login({ body, req, ip }) {
  const username = str(body.username, { required: true, max: 60, field: 'اسم المستخدم' });
  const password = str(body.password, { required: true, max: 200, field: 'الباسورد' });

  // بنحسب المحاولات الفاشلة بس، وفوقيها سقف لعدد الطلبات عشان محدش يغرق السيرفر
  // failed attempts are what count, plus a higher cap on total requests
  if (await tooManyAttempts({ identifier: `staff:${username}`, ip, windowMinutes: 15, max: 10, failuresOnly: true })
      || await tooManyAttempts({ identifier: `staff:${username}`, ip, windowMinutes: 15, max: 80 })) {
    throw new HttpError(429, 'rate_limited', 'محاولات كتير، جرب بعد ربع ساعة');
  }

  const user = await one(
    `SELECT id, username, name_ar, role, password_hash, totp_secret_enc, totp_enabled, is_active,
            failed_attempts, locked_until
       FROM users WHERE username = $1`,
    [username]
  );
  const locked = user && user.locked_until && new Date(user.locked_until) > new Date();
  const ok = user && user.is_active && !locked && auth.verifyPassword(password, user.password_hash);
  await logAttempt({ identifier: `staff:${username}`, ip, success: !!ok });

  if (!ok) {
    if (user) {
      const attempts = num(user.failed_attempts) + 1;
      await query(
        `UPDATE users SET failed_attempts = $2,
                locked_until = CASE WHEN $2 >= 8 THEN now() + interval '15 minutes' ELSE locked_until END
          WHERE id = $1`,
        [user.id, attempts]
      );
    }
    throw new HttpError(401, 'bad_credentials', 'اسم المستخدم أو الباسورد غلط');
  }

  // الباسورد صح: بنصفر عدّاد المحاولات الفاشلة / correct password clears the failure counter
  await query('DELETE FROM login_attempts WHERE identifier = $1 AND success = false', [`staff:${username}`]);

  // حساب المالك بيدخل بالباسورد بس، من غير خطوة كود 2FA
  // the owner account signs in with the password alone: no 2FA code step
  const isOwner = user.role === 'owner';

  // باقي الحسابات زي ما هي: أي حساب مفعّل 2FA بيتطلب منه الكود
  // everyone else is unchanged: an account with 2FA on is asked for the code
  if (!isOwner && user.totp_enabled) {
    return { status: 200, body: { needTotp: true, challenge: signChallenge(user.id) } };
  }
  // والأدمن لازم يفعّل 2FA قبل أول شغل ليه في اللوحة
  // and an admin must set 2FA up before using the panel
  if (!isOwner && user.role === 'admin') {
    // بنعمل جلسة مؤقتة للتفعيل بس
    // this session can only reach the 2FA endpoints
    const pendingSession = await auth.createSession({
      actorType: 'user', userId: user.id, ip, userAgent: req.headers['user-agent'], req,
    });
    return {
      status: 200,
      body: { needTotpSetup: true, user: { id: user.id, username: user.username, name: user.name_ar, role: user.role } },
      cookies: [pendingSession.cookie],
    };
  }

  const session = await auth.createSession({
    actorType: 'user', userId: user.id, ip, userAgent: req.headers['user-agent'], req,
  });
  await query('UPDATE users SET last_login_at = now(), failed_attempts = 0 WHERE id = $1', [user.id]);
  return {
    status: 200,
    body: { ok: true, user: { id: user.id, username: user.username, name: user.name_ar, role: user.role } },
    cookies: [session.cookie],
  };
}

// الخطوة التانية: كود الـ2FA / second step: the six-digit code
async function loginTotp({ body, req, ip }) {
  const userId = readChallenge(body.challenge);
  const code = str(body.code, { required: true, max: 10, field: 'الكود' });
  const user = await one('SELECT id, username, name_ar, role, totp_secret_enc, totp_enabled, is_active FROM users WHERE id = $1', [userId]);
  if (!user || !user.is_active) throw new HttpError(401, 'bad_credentials', 'الحساب مش متاح');
  if (!user.totp_enabled) throw new HttpError(400, 'totp_not_enabled', 'الـ2FA مش مفعّل على الحساب ده');

  const secret = auth.decryptSecret(user.totp_secret_enc);
  if (!auth.verifyTotp(secret, code)) {
    await logAttempt({ identifier: `staff:${user.username}`, ip, success: false });
    throw new HttpError(401, 'bad_code', 'الكود غلط، جرب الكود الجديد');
  }

  await query('UPDATE users SET last_login_at = now(), failed_attempts = 0, locked_until = NULL WHERE id = $1', [user.id]);
  await logAttempt({ identifier: `staff:${user.username}`, ip, success: true });
  const session = await auth.createSession({
    actorType: 'user', userId: user.id, ip, userAgent: req.headers['user-agent'], req,
  });
  return {
    status: 200,
    body: { ok: true, user: { id: user.id, username: user.username, name: user.name_ar, role: user.role } },
    cookies: [session.cookie],
  };
}

async function logout({ req }) {
  const cookie = await auth.destroySession(req);
  return { status: 200, body: { ok: true }, cookies: [cookie] };
}

async function me({ session }) {
  auth.requireStaff(session, ['owner', 'admin', 'staff']);
  const user = await one('SELECT id, username, name_ar, role, totp_enabled FROM users WHERE id = $1', [session.userId]);
  return { status: 200, body: { user } };
}

// ---------------------------------------------------------------------------
// تفعيل الـ2FA / enable two-factor
// ---------------------------------------------------------------------------
async function totpSetup({ session }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const secret = auth.generateTotpSecret();
  const uri = auth.totpUri(secret, session.username || 'admin');
  // بنحفظ السر مشفّر لحد ما يتأكد بكود صحيح / store it encrypted until confirmed
  await query('UPDATE users SET totp_secret_enc = $2, totp_enabled = false WHERE id = $1',
    [session.userId, auth.encryptSecret(secret)]);
  return { status: 200, body: { secret, uri } };
}

async function totpEnable({ session, body }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const code = str(body.code, { required: true, max: 10, field: 'الكود' });
  const user = await one('SELECT totp_secret_enc FROM users WHERE id = $1', [session.userId]);
  if (!user || !user.totp_secret_enc) throw new HttpError(400, 'no_secret', 'اطلب مفتاح الـ2FA الأول');
  const secret = auth.decryptSecret(user.totp_secret_enc);
  if (!auth.verifyTotp(secret, code)) throw new HttpError(400, 'bad_code', 'الكود غلط، جرب تاني');
  await query('UPDATE users SET totp_enabled = true WHERE id = $1', [session.userId]);
  return { status: 200, body: { ok: true } };
}

async function totpDisable({ session, body }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const password = str(body.password, { required: true, max: 200, field: 'الباسورد' });
  const user = await one('SELECT password_hash FROM users WHERE id = $1', [session.userId]);
  if (!auth.verifyPassword(password, user.password_hash)) {
    throw new HttpError(401, 'bad_credentials', 'الباسورد غلط');
  }
  await query('UPDATE users SET totp_enabled = false, totp_secret_enc = NULL WHERE id = $1', [session.userId]);
  return { status: 200, body: { ok: true } };
}

// ---------------------------------------------------------------------------
// إحصائيات اللوحة / dashboard statistics
// ---------------------------------------------------------------------------
async function stats({ session, url }) {
  auth.requireStaff(session);
  const days = int(url.searchParams.get('days'), { min: 1, max: 365 }) || 30;
  const branchId = int(url.searchParams.get('branch'), { min: 1 });

  const totals = await one(
    `SELECT COUNT(*) AS orders_count,
            COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS sales,
            COALESCE(AVG(total) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS avg_order,
            COUNT(*) FILTER (WHERE status IN ('payment_review','whatsapp','pending')) AS need_review,
            COUNT(*) FILTER (WHERE status = 'out_for_delivery') AS on_the_way
       FROM orders
      WHERE created_at > now() - ($1 || ' days')::interval
        AND ($2::int IS NULL OR branch_id = $2)`,
    [String(days), branchId]
  );

  const byDay = await query(
    `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
            COUNT(*) AS orders_count,
            COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'), 0)::float8 AS sales
       FROM orders
      WHERE created_at > now() - ($1 || ' days')::interval
        AND ($2::int IS NULL OR branch_id = $2)
      GROUP BY 1 ORDER BY 1`,
    [String(days), branchId]
  );

  const top = await query(
    `SELECT oi.product_name, SUM(oi.qty) AS qty, SUM(oi.line_total)::float8 AS sales
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE o.created_at > now() - ($1 || ' days')::interval AND o.status <> 'cancelled'
      GROUP BY 1 ORDER BY qty DESC LIMIT 8`,
    [String(days)]
  );

  const low = await lowStock();

  return {
    status: 200,
    body: {
      days,
      kpis: {
        sales: num(totals.sales), orders: num(totals.orders_count),
        avgOrder: Math.round(num(totals.avg_order)), needReview: num(totals.need_review),
        onTheWay: num(totals.on_the_way),
      },
      byDay: byDay.map((d) => ({ day: d.day, orders: num(d.orders_count), sales: num(d.sales) })),
      topProducts: top.map((t) => ({ name: t.product_name, qty: num(t.qty), sales: num(t.sales) })),
      lowStock: low,
    },
  };
}

// الأصناف اللي مخزونها قرب يخلص / items at or below their reorder level
async function lowStock(branchId = null) {
  const rows = await query(
    `SELECT v.id AS variant_id, p.name_ar AS product_name, v.size_ar, v.barcode,
            b.name_ar AS branch_name, s.qty, s.reorder_level
       FROM stock s
       JOIN product_variants v ON v.id = s.variant_id
       JOIN products p ON p.id = v.product_id
       JOIN branches b ON b.id = s.branch_id
      WHERE s.qty <= s.reorder_level AND p.is_active AND v.is_active
        AND ($1::int IS NULL OR s.branch_id = $1)
      ORDER BY (s.qty - s.reorder_level) ASC, p.name_ar ASC
      LIMIT 100`,
    [branchId]
  );
  return rows.map((r) => ({
    variantId: r.variant_id, name: r.product_name, size: r.size_ar || '',
    barcode: r.barcode || '', branch: r.branch_name, qty: num(r.qty), reorderLevel: num(r.reorder_level),
  }));
}

// ---------------------------------------------------------------------------
// الطلبات / orders
// ---------------------------------------------------------------------------
async function listOrders({ session, url }) {
  auth.requireStaff(session);
  const status = url.searchParams.get('status') || '';
  const q = str(url.searchParams.get('q'), { max: 60 }) || '';
  const limit = int(url.searchParams.get('limit'), { min: 1, max: 200 }) || 50;
  const branchId = int(url.searchParams.get('branch'), { min: 1 });

  const rows = await query(
    `SELECT o.id, o.order_no, o.customer_name, o.customer_phone, o.status, o.total::float8 AS total,
            o.payment_method, o.payment_status, o.created_at, o.locked_at,
            a.name_ar AS area_name, b.name_ar AS branch_name, d.name_ar AS driver_name
       FROM orders o
       LEFT JOIN areas a ON a.id = o.area_id
       LEFT JOIN branches b ON b.id = o.branch_id
       LEFT JOIN drivers d ON d.id = o.driver_id
      WHERE ($1 = '' OR o.status = $1)
        AND ($2 = '' OR o.order_no ILIKE '%' || $2 || '%' OR o.customer_phone LIKE '%' || $2 || '%'
             OR o.customer_name ILIKE '%' || $2 || '%')
        AND ($3::int IS NULL OR o.branch_id = $3)
      ORDER BY o.created_at DESC
      LIMIT $4`,
    [status, q, branchId, limit]
  );

  return {
    status: 200,
    body: {
      orders: rows.map((o) => ({
        id: o.id, orderNo: o.order_no, name: o.customer_name, phone: o.customer_phone,
        status: o.status, total: num(o.total), payment: o.payment_method,
        paymentStatus: o.payment_status, area: o.area_name, branch: o.branch_name,
        driver: o.driver_name || '', locked: !!o.locked_at, createdAt: o.created_at,
      })),
    },
  };
}

async function getOrderDetail({ session, params }) {
  auth.requireStaff(session);
  const order = await orders.getOrder(int(params.id, { required: true, min: 1 }));
  if (!order) throw new HttpError(404, 'not_found', 'الطلب مش موجود');
  return { status: 200, body: { order } };
}

async function patchOrder({ session, params, body, ip }) {
  auth.requireStaff(session);
  const orderId = int(params.id, { required: true, min: 1 });

  // تعديل الأصناف لو الطلب لسه مفتوح / edit items while the order is open
  if (Array.isArray(body.items)) {
    const result = await orders.editOrderItems({
      orderId, items: body.items, session, note: str(body.note, { max: 300, field: 'الملاحظة' }) || '',
    });
    await auth.audit({ session, action: 'order.edit', entity: 'order', entityId: orderId, detail: result, ip });
    return { status: 200, body: { ok: true, ...result } };
  }

  if (body.status) {
    const result = await orders.setOrderStatus({
      orderId, toStatus: body.status, session,
      note: str(body.note, { max: 300, field: 'الملاحظة' }) || '',
      driverId: body.driverId ? int(body.driverId, { min: 1 }) : null, ip,
    });
    await auth.audit({ session, action: 'order.status', entity: 'order', entityId: orderId, detail: result, ip });
    return { status: 200, body: { ok: true, ...result } };
  }

  // تحديث المندوب أو حالة الدفع / driver or payment update
  const patch = [];
  const params2 = [orderId];
  if (body.driverId !== undefined) {
    params2.push(body.driverId ? int(body.driverId, { min: 1 }) : null);
    patch.push(`driver_id = $${params2.length}`);
  }
  if (body.paymentStatus) {
    params2.push(oneOf(body.paymentStatus, ['unpaid', 'review', 'paid'], { field: 'حالة الدفع' }));
    patch.push(`payment_status = $${params2.length}`);
  }
  if (!patch.length) throw new HttpError(400, 'nothing_to_update', 'مفيش حاجة تتعدل');
  patch.push('updated_at = now()');
  await query(`UPDATE orders SET ${patch.join(', ')} WHERE id = $1`, params2);
  await auth.audit({ session, action: 'order.update', entity: 'order', entityId: orderId, detail: body, ip });
  return { status: 200, body: { ok: true } };
}

async function orderInvoice({ session, params, url }) {
  auth.requireStaff(session);
  const order = await orders.getOrder(int(params.id, { required: true, min: 1 }));
  if (!order) throw new HttpError(404, 'not_found', 'الطلب مش موجود');
  const settings = await catalog.publicSettings();
  const format = oneOf(url.searchParams.get('format') || 'a4', ['a4', 'thermal']) || 'a4';
  return { status: 200, html: invoiceHtml(order, { ...prefix(settings) }, format) };
}

function prefix(settings) {
  const out = {};
  for (const [k, v] of Object.entries(settings)) out[`public.${k}`] = v;
  return out;
}

// ---------------------------------------------------------------------------
// المنتجات / products
// ---------------------------------------------------------------------------
async function listProducts({ session, url }) {
  auth.requireStaff(session);
  const q = str(url.searchParams.get('q'), { max: 60 }) || '';
  const cat = str(url.searchParams.get('cat'), { max: 40 }) || '';
  const branchId = int(url.searchParams.get('branch'), { min: 1 });
  const rows = await query(
    `SELECT p.id, p.name_ar, p.brand_ar, p.category_id, p.description_ar, p.image_url, p.is_active,
            v.id AS variant_id, v.size_ar, v.sku, v.barcode, v.price::float8 AS price,
            v.old_price::float8 AS old_price, v.is_active AS variant_active,
            COALESCE(s.qty, 0) AS qty, COALESCE(s.reorder_level, 10) AS reorder_level
       FROM products p
       LEFT JOIN product_variants v ON v.product_id = p.id
       LEFT JOIN stock s ON s.variant_id = v.id AND ($3::int IS NULL OR s.branch_id = $3)
      WHERE ($1 = '' OR p.search_norm LIKE '%' || $1 || '%' OR v.barcode = $1 OR lower(v.sku) = lower($1))
        AND ($2 = '' OR p.category_id = $2)
      ORDER BY p.id, v.id
      LIMIT 500`,
    [normalizeArabic(q) || q, cat, branchId]
  );

  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.id)) {
      map.set(r.id, {
        id: r.id, name: r.name_ar, brand: r.brand_ar || '', cat: r.category_id,
        desc: r.description_ar || '', img: r.image_url || '', active: r.is_active, variants: [],
      });
    }
    if (r.variant_id) {
      map.get(r.id).variants.push({
        id: r.variant_id, size: r.size_ar || '', sku: r.sku || '', barcode: r.barcode || '',
        price: num(r.price), oldPrice: r.old_price === null ? null : num(r.old_price),
        active: r.variant_active, qty: num(r.qty), reorderLevel: num(r.reorder_level),
      });
    }
  }
  return { status: 200, body: { products: [...map.values()] } };
}

async function createProduct({ session, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const name = str(body.name, { required: true, min: 2, max: 200, field: 'اسم المنتج' });
  const brand = str(body.brand, { max: 80, field: 'البراند' });
  const categoryId = str(body.categoryId, { max: 40, field: 'القسم' });
  const description = str(body.desc, { max: 2000, field: 'الوصف' });
  const image = str(body.img, { max: 300, field: 'الصورة' });
  const variants = Array.isArray(body.variants) && body.variants.length ? body.variants : [{}];

  const result = await withTransaction(async (q) => {
    const rows = await q(
      `INSERT INTO products (name_ar, brand_ar, category_id, description_ar, image_url, search_norm)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [name, brand, categoryId, description, image, normalizeArabic(`${name} ${brand || ''}`)]
    );
    const productId = rows[0].id;
    for (const variant of variants) {
      const variantId = await insertVariant(q, productId, variant);
      // الرصيد الافتتاحي لكل فرع وقت الإضافة / opening stock per branch
      const lines = Array.isArray(variant.stock) ? variant.stock : [];
      for (const line of lines) {
        await setOpeningStock(q, variantId, line, session.userId);
      }
    }
    return productId;
  });

  await auth.audit({ session, action: 'product.create', entity: 'product', entityId: result, detail: { name }, ip });
  return { status: 201, body: { ok: true, id: result } };
}

async function insertVariant(q, productId, variant) {
  const size = str(variant.size, { max: 60, field: 'الحجم' });
  const sku = str(variant.sku, { max: 40, field: 'الكود' });
  const code = barcode(variant.barcode);
  const price = money(variant.price, { required: true, field: 'السعر' });
  const oldPrice = money(variant.oldPrice, { field: 'السعر القديم' });
  const rows = await q(
    `INSERT INTO product_variants (product_id, size_ar, sku, barcode, price, old_price)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [productId, size, sku, code, price, oldPrice]
  );
  return rows[0].id;
}

// رصيد افتتاحي لمنتج جديد في فرع واحد / opening stock for one branch of a new product
async function setOpeningStock(q, variantId, line, userId) {
  const branchId = int(line && line.branchId, { required: true, min: 1, field: 'الفرع' });
  const qty = int(line && line.qty, { min: 0, max: 1000000, field: 'الكمية' }) || 0;
  const branch = await q('SELECT id FROM branches WHERE id = $1', [branchId]);
  if (!branch.length) throw new HttpError(400, 'bad_branch', 'الفرع مش موجود');
  await q(
    `INSERT INTO stock (variant_id, branch_id, qty, updated_at) VALUES ($1,$2,$3,now())
     ON CONFLICT (variant_id, branch_id) DO UPDATE SET qty = $3, updated_at = now()`,
    [variantId, branchId, qty]
  );
  if (qty > 0) {
    await q(
      `INSERT INTO stock_movements (variant_id, branch_id, delta, reason, actor_user_id, note)
       VALUES ($1,$2,$3,'receive',$4,$5)`,
      [variantId, branchId, qty, userId, 'رصيد افتتاحي']
    );
  }
}

async function patchProduct({ session, params, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const id = int(params.id, { required: true, min: 1 });
  const patch = [];
  const values = [id];
  const set = (column, value) => { values.push(value); patch.push(`${column} = $${values.length}`); };

  if (body.name !== undefined) set('name_ar', str(body.name, { required: true, min: 2, max: 200, field: 'اسم المنتج' }));
  if (body.brand !== undefined) set('brand_ar', str(body.brand, { max: 80, field: 'البراند' }));
  if (body.categoryId !== undefined) set('category_id', str(body.categoryId, { max: 40, field: 'القسم' }));
  if (body.desc !== undefined) set('description_ar', str(body.desc, { max: 2000, field: 'الوصف' }));
  if (body.img !== undefined) set('image_url', str(body.img, { max: 300, field: 'الصورة' }));
  if (body.active !== undefined) set('is_active', bool(body.active, true));
  if (!patch.length) throw new HttpError(400, 'nothing_to_update', 'مفيش حاجة تتعدل');

  const current = await one('SELECT name_ar, brand_ar FROM products WHERE id = $1', [id]);
  if (!current) throw new HttpError(404, 'not_found', 'المنتج مش موجود');
  set('search_norm', normalizeArabic(`${body.name || current.name_ar} ${body.brand || current.brand_ar || ''}`));
  patch.push('updated_at = now()');
  await query(`UPDATE products SET ${patch.join(', ')} WHERE id = $1`, values);
  await auth.audit({ session, action: 'product.update', entity: 'product', entityId: id, detail: body, ip });
  return { status: 200, body: { ok: true } };
}

async function patchVariant({ session, params, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const id = int(params.id, { required: true, min: 1 });
  const patch = [];
  const values = [id];
  const set = (column, value) => { values.push(value); patch.push(`${column} = $${values.length}`); };

  if (body.size !== undefined) set('size_ar', str(body.size, { max: 60, field: 'الحجم' }));
  if (body.sku !== undefined) set('sku', str(body.sku, { max: 40, field: 'الكود' }));
  if (body.barcode !== undefined) set('barcode', barcode(body.barcode));
  if (body.price !== undefined) set('price', money(body.price, { required: true, field: 'السعر' }));
  if (body.oldPrice !== undefined) set('old_price', money(body.oldPrice, { field: 'السعر القديم' }));
  if (body.active !== undefined) set('is_active', bool(body.active, true));
  if (!patch.length) throw new HttpError(400, 'nothing_to_update', 'مفيش حاجة تتعدل');
  patch.push('updated_at = now()');
  await query(`UPDATE product_variants SET ${patch.join(', ')} WHERE id = $1`, values);
  await auth.audit({ session, action: 'variant.update', entity: 'variant', entityId: id, detail: body, ip });
  return { status: 200, body: { ok: true } };
}

async function addVariant({ session, params, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const productId = int(params.id, { required: true, min: 1 });
  const exists = await one('SELECT id FROM products WHERE id = $1', [productId]);
  if (!exists) throw new HttpError(404, 'not_found', 'المنتج مش موجود');
  const variantId = await withTransaction((q) => insertVariant(q, productId, body));
  await auth.audit({ session, action: 'variant.create', entity: 'product', entityId: productId, detail: body, ip });
  return { status: 201, body: { ok: true, id: variantId } };
}

// ---------------------------------------------------------------------------
// حذف منتج / delete a product
// المنتج اللي دخل في طلبات مش بنمسحه (ده بيكسر سجل الطلبات)، بنوقفه بدل كده
// وبيختفي من المتجر. اللي لسه مطلوبش بيتشال نهائي مع أحجامه ومخزونه.
// A product that appears in orders is not deleted (that would break order
// history): it is hidden from the shop instead. Anything never ordered is
// removed for good, together with its sizes and stock.
// ---------------------------------------------------------------------------
async function deleteProduct({ session, params, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const id = int(params.id, { required: true, min: 1 });
  const product = await one('SELECT id, name_ar FROM products WHERE id = $1', [id]);
  if (!product) throw new HttpError(404, 'not_found', 'المنتج مش موجود');

  const used = await one(
    `SELECT 1 FROM order_items oi
       JOIN product_variants v ON v.id = oi.variant_id
      WHERE v.product_id = $1
      LIMIT 1`,
    [id]
  );

  if (used) {
    await query('UPDATE products SET is_active = false, updated_at = now() WHERE id = $1', [id]);
    await query('UPDATE product_variants SET is_active = false, updated_at = now() WHERE product_id = $1', [id]);
    await auth.audit({ session, action: 'product.deactivate', entity: 'product', entityId: id, detail: { name: product.name_ar }, ip });
    return {
      status: 200,
      body: {
        ok: true, deleted: false, deactivated: true,
        message: 'المنتج عليه طلبات قديمة، فاتوقف ومش هيظهر في المتجر. سجل الطلبات زي ما هو.',
      },
    };
  }

  // الحذف النهائي: الأحجام والمخزون وحركاته بيتشالوا مع المنتج (cascade)
  await query('DELETE FROM products WHERE id = $1', [id]);
  await auth.audit({ session, action: 'product.delete', entity: 'product', entityId: id, detail: { name: product.name_ar }, ip });
  return { status: 200, body: { ok: true, deleted: true, message: 'المنتج اتمسح خلاص' } };
}

// ---------------------------------------------------------------------------
// المخزون / stock adjustments
// ---------------------------------------------------------------------------
async function setStock({ session, body, ip }) {
  auth.requireStaff(session);
  const variantId = int(body.variantId, { required: true, min: 1, field: 'المنتج' });
  const branchId = int(body.branchId, { required: true, min: 1, field: 'الفرع' });
  const qty = int(body.qty, { required: true, min: 0, max: 1000000, field: 'الكمية' });
  const note = str(body.note, { max: 300, field: 'الملاحظة' });

  const result = await withTransaction(async (q) => {
    const current = await q('SELECT qty FROM stock WHERE variant_id = $1 AND branch_id = $2', [variantId, branchId]);
    const before = current.length ? num(current[0].qty) : 0;
    const delta = qty - before;
    await q(
      `INSERT INTO stock (variant_id, branch_id, qty, updated_at) VALUES ($1,$2,$3,now())
       ON CONFLICT (variant_id, branch_id) DO UPDATE SET qty = $3, updated_at = now()`,
      [variantId, branchId, qty]
    );
    if (delta !== 0) {
      await q(
        `INSERT INTO stock_movements (variant_id, branch_id, delta, reason, actor_user_id, note)
         VALUES ($1,$2,$3,'adjust',$4,$5)`,
        [variantId, branchId, delta, session.userId, note || 'تعديل مخزون يدوي']
      );
    }
    return { before, after: qty, delta };
  });

  await auth.audit({ session, action: 'stock.set', entity: 'variant', entityId: variantId, detail: result, ip });
  return { status: 200, body: { ok: true, ...result } };
}

async function stockAlerts({ session, url }) {
  auth.requireStaff(session);
  const branchId = int(url.searchParams.get('branch'), { min: 1 });
  return { status: 200, body: { items: await lowStock(branchId) } };
}

// ---------------------------------------------------------------------------
// التقييمات / reviews moderation
// ---------------------------------------------------------------------------
async function listReviewsAdmin({ session, url }) {
  auth.requireStaff(session);
  const status = oneOf(url.searchParams.get('status') || 'pending', ['pending', 'approved', 'rejected', 'all']) || 'pending';
  const rows = await query(
    `SELECT r.id, r.name, r.phone, r.rating, r.body, r.status, r.created_at, p.name_ar AS product_name
       FROM reviews r JOIN products p ON p.id = r.product_id
      WHERE ($1 = 'all' OR r.status = $1)
      ORDER BY r.created_at DESC LIMIT 200`,
    [status]
  );
  return {
    status: 200,
    body: {
      reviews: rows.map((r) => ({
        id: r.id, name: r.name, phone: r.phone, rating: r.rating, body: r.body || '',
        status: r.status, product: r.product_name, createdAt: r.created_at,
      })),
    },
  };
}

async function patchReview({ session, params, body, ip }) {
  auth.requireStaff(session);
  const id = int(params.id, { required: true, min: 1 });
  const status = oneOf(body.status, ['approved', 'rejected', 'pending'], { required: true, field: 'الحالة' });
  await query(
    `UPDATE reviews SET status = $2, moderated_by = $3, moderated_at = now() WHERE id = $1`,
    [id, status, session.userId]
  );
  await auth.audit({ session, action: 'review.moderate', entity: 'review', entityId: id, detail: { status }, ip });
  return { status: 200, body: { ok: true } };
}

// ---------------------------------------------------------------------------
// المندوبين والمناطق / drivers and delivery areas
// ---------------------------------------------------------------------------
async function listDrivers({ session }) {
  auth.requireStaff(session);
  const rows = await query(
    `SELECT d.id, d.name_ar, d.phone, d.branch_id, d.is_active, b.name_ar AS branch_name
       FROM drivers d LEFT JOIN branches b ON b.id = d.branch_id ORDER BY d.id`
  );
  return {
    status: 200,
    body: {
      drivers: rows.map((d) => ({
        id: d.id, name: d.name_ar, phone: d.phone || '', branchId: d.branch_id,
        branch: d.branch_name || '', active: d.is_active,
      })),
    },
  };
}

async function createDriver({ session, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const name = str(body.name, { required: true, min: 2, max: 80, field: 'اسم المندوب' });
  const phoneValue = body.phone ? phone(body.phone) : null;
  const branchId = int(body.branchId, { min: 1, field: 'الفرع' });
  const rows = await query(
    'INSERT INTO drivers (name_ar, phone, branch_id) VALUES ($1,$2,$3) RETURNING id',
    [name, phoneValue, branchId]
  );
  await auth.audit({ session, action: 'driver.create', entity: 'driver', entityId: rows[0].id, detail: { name }, ip });
  return { status: 201, body: { ok: true, id: rows[0].id } };
}

async function patchDriver({ session, params, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const id = int(params.id, { required: true, min: 1 });
  const patch = [];
  const values = [id];
  const set = (column, value) => { values.push(value); patch.push(`${column} = $${values.length}`); };
  if (body.name !== undefined) set('name_ar', str(body.name, { required: true, min: 2, max: 80, field: 'اسم المندوب' }));
  if (body.phone !== undefined) set('phone', body.phone ? phone(body.phone) : null);
  if (body.branchId !== undefined) set('branch_id', int(body.branchId, { min: 1 }));
  if (body.active !== undefined) set('is_active', bool(body.active, true));
  if (!patch.length) throw new HttpError(400, 'nothing_to_update', 'مفيش حاجة تتعدل');
  await query(`UPDATE drivers SET ${patch.join(', ')} WHERE id = $1`, values);
  await auth.audit({ session, action: 'driver.update', entity: 'driver', entityId: id, detail: body, ip });
  return { status: 200, body: { ok: true } };
}

async function listAreasAdmin({ session }) {
  auth.requireStaff(session);
  const areas = await catalog.listAreas();
  const branches = await catalog.listBranches();
  return { status: 200, body: { areas, branches } };
}

async function patchArea({ session, params, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const id = int(params.id, { required: true, min: 1 });
  const patch = [];
  const values = [id];
  const set = (column, value) => { values.push(value); patch.push(`${column} = $${values.length}`); };
  if (body.name !== undefined) set('name_ar', str(body.name, { required: true, min: 2, max: 60, field: 'اسم المنطقة' }));
  if (body.fee !== undefined) set('fee', money(body.fee, { required: true, field: 'رسوم التوصيل' }));
  if (body.etaMinutes !== undefined) set('eta_minutes', int(body.etaMinutes, { min: 0, max: 10000 }));
  if (body.branchId !== undefined) set('branch_id', int(body.branchId, { min: 1 }));
  if (body.active !== undefined) set('is_active', bool(body.active, true));
  if (!patch.length) throw new HttpError(400, 'nothing_to_update', 'مفيش حاجة تتعدل');
  await query(`UPDATE areas SET ${patch.join(', ')} WHERE id = $1`, values);
  await auth.audit({ session, action: 'area.update', entity: 'area', entityId: id, detail: body, ip });
  return { status: 200, body: { ok: true } };
}

// ---------------------------------------------------------------------------
// الإعدادات / store settings
// ---------------------------------------------------------------------------
async function getSettings({ session }) {
  auth.requireStaff(session);
  const rows = await query('SELECT key, value FROM settings ORDER BY key');
  return { status: 200, body: { settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) } };
}

async function putSettings({ session, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  const entries = Object.entries(body.settings || {});
  if (!entries.length) throw new HttpError(400, 'nothing_to_update', 'مفيش إعدادات تتحدث');
  await withTransaction(async (q) => {
    for (const [key, value] of entries) {
      if (!/^public\.[a-z0-9_.]{2,40}$/.test(key)) fail('مفتاح الإعداد غير صحيح');
      await q(
        `INSERT INTO settings (key, value, updated_at) VALUES ($1,$2,now())
         ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()`,
        [key, JSON.stringify(value)]
      );
    }
  });
  await auth.audit({ session, action: 'settings.update', entity: 'settings', detail: body, ip });
  return { status: 200, body: { ok: true } };
}

// ---------------------------------------------------------------------------
// المستخدمين / staff accounts (owner only)
// ---------------------------------------------------------------------------
async function listUsers({ session }) {
  auth.requireStaff(session, ['owner']);
  const rows = await query('SELECT id, username, name_ar, role, totp_enabled, is_active, last_login_at FROM users ORDER BY id');
  return { status: 200, body: { users: rows } };
}

async function createUser({ session, body, ip }) {
  auth.requireStaff(session, ['owner']);
  const username = slug(body.username, { required: true, field: 'اسم المستخدم' });
  const name = str(body.name, { required: true, min: 2, max: 80, field: 'الاسم' });
  const role = oneOf(body.role, ['admin', 'staff'], { required: true, field: 'الصلاحية' });
  const password = str(body.password, { required: true, min: 10, max: 100, field: 'الباسورد' });
  const exists = await one('SELECT id FROM users WHERE username = $1', [username]);
  if (exists) throw new HttpError(409, 'exists', 'اسم المستخدم مستخدم بالفعل');
  const rows = await query(
    'INSERT INTO users (username, name_ar, role, password_hash) VALUES ($1,$2,$3,$4) RETURNING id',
    [username, name, role, auth.hashPassword(password)]
  );
  await auth.audit({ session, action: 'user.create', entity: 'user', entityId: rows[0].id, detail: { username, role }, ip });
  return { status: 201, body: { ok: true, id: rows[0].id } };
}

async function patchUser({ session, params, body, ip }) {
  auth.requireStaff(session, ['owner']);
  const id = int(params.id, { required: true, min: 1 });
  const patch = [];
  const values = [id];
  const set = (column, value) => { values.push(value); patch.push(`${column} = $${values.length}`); };
  if (body.name !== undefined) set('name_ar', str(body.name, { required: true, min: 2, max: 80, field: 'الاسم' }));
  if (body.role !== undefined) set('role', oneOf(body.role, ['owner', 'admin', 'staff'], { required: true, field: 'الصلاحية' }));
  if (body.active !== undefined) set('is_active', bool(body.active, true));
  if (body.password !== undefined) set('password_hash', auth.hashPassword(str(body.password, { required: true, min: 10, max: 100, field: 'الباسورد' })));
  if (!patch.length) throw new HttpError(400, 'nothing_to_update', 'مفيش حاجة تتعدل');
  patch.push('updated_at = now()');
  await query(`UPDATE users SET ${patch.join(', ')} WHERE id = $1`, values);
  await auth.audit({ session, action: 'user.update', entity: 'user', entityId: id, detail: { ...body, password: undefined }, ip });
  return { status: 200, body: { ok: true } };
}

// ---------------------------------------------------------------------------
// تصدير واستيراد CSV / CSV export and import
// ---------------------------------------------------------------------------
async function exportProducts({ session }) {
  auth.requireStaff(session);
  const branches = await catalog.listBranches();
  const rows = await query(
    `SELECT p.id, p.name_ar, p.brand_ar, p.category_id, p.description_ar, p.image_url,
            v.id AS variant_id, v.size_ar, v.sku, v.barcode, v.price::float8 AS price,
            v.old_price::float8 AS old_price, v.is_active AS variant_active
       FROM products p LEFT JOIN product_variants v ON v.product_id = p.id
      ORDER BY p.id, v.id`
  );
  const stockRows = await query(`SELECT variant_id, branch_id, qty, reorder_level FROM stock`);
  const stockMap = new Map(stockRows.map((s) => [`${s.variant_id}:${s.branch_id}`, s]));

  const header = ['name', 'brand', 'category', 'description', 'image', 'size', 'sku', 'barcode', 'price', 'old_price',
    ...branches.map((b) => `stock_${b.code}`), 'reorder_level'];
  const data = rows.map((r) => {
    const stockCells = branches.map((b) => {
      const s = stockMap.get(`${r.variant_id}:${b.id}`);
      return s ? num(s.qty) : 0;
    });
    const firstStock = stockMap.get(`${r.variant_id}:${branches[0] ? branches[0].id : 0}`);
    return [r.name_ar, r.brand_ar || '', r.category_id || '', r.description_ar || '', r.image_url || '',
      r.size_ar || '', r.sku || '', r.barcode || '', num(r.price), r.old_price === null ? '' : num(r.old_price),
      ...stockCells, firstStock ? num(firstStock.reorder_level) : 10];
  });

  const csv = toCsv(header, data);
  return { status: 200, file: { name: `elsafeer-products-${Date.now()}.csv`, type: 'text/csv; charset=utf-8', body: csv } };
}

async function exportOrders({ session, url }) {
  auth.requireStaff(session);
  const days = int(url.searchParams.get('days'), { min: 1, max: 3650 }) || 90;
  const rows = await query(
    `SELECT o.order_no, o.created_at, o.customer_name, o.customer_phone, a.name_ar AS area_name,
            b.name_ar AS branch_name, o.status, o.payment_method, o.payment_status,
            o.subtotal::float8 AS subtotal, o.discount::float8 AS discount, o.fee::float8 AS fee,
            o.total::float8 AS total, d.name_ar AS driver_name
       FROM orders o
       LEFT JOIN areas a ON a.id = o.area_id
       LEFT JOIN branches b ON b.id = o.branch_id
       LEFT JOIN drivers d ON d.id = o.driver_id
      WHERE o.created_at > now() - ($1 || ' days')::interval
      ORDER BY o.created_at DESC`,
    [String(days)]
  );
  const header = ['order_no', 'date', 'customer', 'phone', 'area', 'branch', 'status', 'payment', 'payment_status',
    'subtotal', 'discount', 'fee', 'total', 'driver'];
  const data = rows.map((r) => [r.order_no, r.created_at, r.customer_name, r.customer_phone, r.area_name || '',
    r.branch_name || '', r.status, r.payment_method, r.payment_status,
    num(r.subtotal), num(r.discount), num(r.fee), num(r.total), r.driver_name || '']);
  const csv = toCsv(header, data);
  return { status: 200, file: { name: `elsafeer-orders-${Date.now()}.csv`, type: 'text/csv; charset=utf-8', body: csv } };
}

// استيراد المنتجات من CSV / import products from CSV text
async function importProducts({ session, body, ip }) {
  auth.requireStaff(session, ['owner', 'admin']);
  // النص الخام بيوصل جوه body.text / the raw CSV arrives as body.text
  const rows = parseCsv((body && body.text) || '');
  if (rows.length < 2) throw new HttpError(400, 'empty_file', 'الملف فاضي أو مش CSV صحيح');
  const header = rows[0].map((h) => String(h).trim().toLowerCase());
  const index = (name) => header.indexOf(name);
  const col = {
    name: index('name'), brand: index('brand'), category: index('category'),
    description: index('description'), image: index('image'), size: index('size'),
    sku: index('sku'), barcode: index('barcode'), price: index('price'),
    oldPrice: index('old_price'), reorder: index('reorder_level'),
  };
  if (col.name < 0 || col.price < 0) throw new HttpError(400, 'bad_header', 'الملف لازم يكون فيه عمود name وعمود price');

  const branches = await catalog.listBranches();
  const stockCols = branches
    .map((b) => ({ branchId: b.id, at: index(`stock_${b.code}`) }))
    .filter((s) => s.at >= 0);

  const result = { created: 0, updated: 0, failed: [], rows: rows.length - 1 };

  await withTransaction(async (q) => {
    for (let i = 1; i < rows.length; i += 1) {
      const row = rows[i];
      const lineNo = i + 1;
      const get = (at) => (at >= 0 && row[at] !== undefined ? String(row[at]).trim() : '');
      try {
        const name = get(col.name);
        if (!name) throw new Error('اسم المنتج فاضي');
        const price = Number(get(col.price).replace(/[^\d.]/g, ''));
        if (!Number.isFinite(price) || price < 0) throw new Error('السعر غير صحيح');
        const brand = get(col.brand);
        const size = get(col.size);
        const sku = get(col.sku) || null;
        const code = get(col.barcode) || null;

        // المنتج بيتطابق بالكود أو بالاسم / match by SKU first, then by name
        let productId = null;
        if (sku) {
          const found = await q(
            `SELECT v.product_id FROM product_variants v WHERE lower(v.sku) = lower($1) LIMIT 1`, [sku]
          );
          if (found.length) productId = found[0].product_id;
        }
        if (!productId) {
          const found = await q(
            `SELECT id FROM products WHERE search_norm = $1 LIMIT 1`, [normalizeArabic(`${name} ${brand}`)]
          );
          if (found.length) productId = found[0].id;
        }

        if (!productId) {
          const inserted = await q(
            `INSERT INTO products (name_ar, brand_ar, category_id, description_ar, image_url, search_norm)
             VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
            [name, brand || null, get(col.category) || null, get(col.description) || null,
              get(col.image) || null, normalizeArabic(`${name} ${brand}`)]
          );
          productId = inserted[0].id;
          result.created += 1;
        } else {
          result.updated += 1;
        }

        // الحجم/الباركود: تحديث أو إضافة / update the variant or create it
        let variantId = null;
        if (sku || code) {
          const found = await q(
            `SELECT id FROM product_variants WHERE ($1::text IS NOT NULL AND lower(sku) = lower($1))
                OR ($2::text IS NOT NULL AND barcode = $2) LIMIT 1`,
            [sku, code]
          );
          if (found.length) variantId = found[0].id;
        }
        const oldPrice = get(col.oldPrice) ? Number(get(col.oldPrice).replace(/[^\d.]/g, '')) : null;
        if (variantId) {
          await q(
            `UPDATE product_variants SET size_ar = COALESCE($2, size_ar), price = $3,
                    old_price = $4, updated_at = now() WHERE id = $1`,
            [variantId, size || null, price, Number.isFinite(oldPrice) ? oldPrice : null]
          );
        } else {
          const inserted = await q(
            `INSERT INTO product_variants (product_id, size_ar, sku, barcode, price, old_price)
             VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
            [productId, size || null, sku, code, price, Number.isFinite(oldPrice) ? oldPrice : null]
          );
          variantId = inserted[0].id;
        }

        // الكميات لكل فرع / per-branch quantities
        const reorder = get(col.reorder) ? Number(get(col.reorder)) : 10;
        for (const stockCol of stockCols) {
          const raw = get(stockCol.at);
          if (raw === '') continue;
          const qty = Number(raw);
          if (!Number.isFinite(qty) || qty < 0) throw new Error('كمية غير صحيحة');
          const before = await q(
            'SELECT qty FROM stock WHERE variant_id = $1 AND branch_id = $2', [variantId, stockCol.branchId]
          );
          const previous = before.length ? num(before[0].qty) : 0;
          await q(
            `INSERT INTO stock (variant_id, branch_id, qty, reorder_level, updated_at)
             VALUES ($1,$2,$3,$4,now())
             ON CONFLICT (variant_id, branch_id)
             DO UPDATE SET qty = $3, reorder_level = $4, updated_at = now()`,
            [variantId, stockCol.branchId, Math.round(qty), Number.isFinite(reorder) ? Math.round(reorder) : 10]
          );
          if (Math.round(qty) !== previous) {
            await q(
              `INSERT INTO stock_movements (variant_id, branch_id, delta, reason, actor_user_id, note)
               VALUES ($1,$2,$3,'import',$4,$5)`,
              [variantId, stockCol.branchId, Math.round(qty) - previous, session.userId, 'استيراد من ملف']
            );
          }
        }
      } catch (err) {
        result.failed.push({ line: lineNo, error: err.message });
      }
    }
  });

  await auth.audit({ session, action: 'product.import', entity: 'product', detail: { created: result.created, updated: result.updated, failed: result.failed.length }, ip });
  return { status: 200, body: { ok: true, ...result } };
}

module.exports = {
  login, loginTotp, logout, me,
  totpSetup, totpEnable, totpDisable,
  stats, lowStock,
  listOrders, getOrderDetail, patchOrder, orderInvoice,
  listProducts, createProduct, patchProduct, deleteProduct, patchVariant, addVariant,
  setStock, stockAlerts,
  listReviewsAdmin, patchReview,
  listDrivers, createDriver, patchDriver,
  listAreasAdmin, patchArea,
  getSettings, putSettings,
  listUsers, createUser, patchUser,
  exportProducts, exportOrders, importProducts,
};
