'use strict';
// ============================================================================
// الطلبات والمخزون / Orders and stock
// ----------------------------------------------------------------------------
// القواعد المتفق عليها مع كريم:
// 1) الطلب بيتسجل من غير أي خصم مخزون.
// 2) المخزون بيتخصم مرة واحدة بس لما الموظف يأكّد الطلب.
// 3) الموظف يقدر يعدّل الطلب لحد ما يخرج مع المندوب، وبعد كده يتقفل.
// 4) العميل يقدر يلغي بنفسه قبل ما الطلب يخرج مع المندوب.
// 5) الإلغاء بعد الخصم بيرجّع المخزون تاني.
// Agreed rules: stock is deducted only when staff confirms; the order can be
// edited until it leaves with a driver and is locked after that; the customer
// can cancel before it leaves; cancelling restores any deducted stock.
// ============================================================================

const { query, one, withTransaction, num } = require('./db');
const { HttpError } = require('./http');
const { money, int, str, phone: phoneValidator, oneOf } = require('./validate');

// كل الحالات المسموحة / every order status the system knows
const STATUSES = ['whatsapp', 'pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled', 'payment_review'];

// الانتقالات المسموحة بين الحالات / allowed status transitions
const TRANSITIONS = {
  whatsapp: ['pending', 'confirmed', 'payment_review', 'cancelled'],
  pending: ['confirmed', 'payment_review', 'cancelled'],
  payment_review: ['confirmed', 'pending', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
};

// الحالات اللي بعدها الطلب مقفول / once reached, the order is locked
const LOCKED_STATUSES = ['out_for_delivery', 'delivered', 'cancelled'];

// الحالات اللي العميل يقدر يلغي فيها / statuses where a customer may cancel
const CUSTOMER_CANCELLABLE = ['whatsapp', 'pending', 'payment_review', 'confirmed', 'preparing'];

function orderNoFromSeq(seq) {
  const year = new Date().getFullYear();
  return `ES-${year}-${String(seq).padStart(4, '0')}`;
}

// ---------------------------------------------------------------------------
// حساب الإجماليات على السيرفر / server-side totals
// السعر بيتقرأ من قاعدة البيانات، مش من المتصفح، عشان محدش يغيّر السعر.
// Prices are read from the database, never trusted from the browser.
// ---------------------------------------------------------------------------
async function computeTotals({ items, areaId, deliveryMethod, couponCode }) {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'empty_cart', 'السلة فاضية');
  if (items.length > 50) throw new HttpError(400, 'too_many_items', 'عدد الأصناف أكبر من المسموح');

  // تنظيف الأصناف / clean the lines
  const wanted = new Map();
  for (const raw of items) {
    const variantId = int(raw.variantId ?? raw.id, { required: true, min: 1, field: 'المنتج' });
    const qty = int(raw.qty, { required: true, min: 1, max: 999, field: 'الكمية' });
    wanted.set(variantId, (wanted.get(variantId) || 0) + qty);
  }
  const variantIds = [...wanted.keys()];

  const rows = await query(
    `SELECT v.id, v.product_id, v.price::float8 AS price, v.size_ar, v.sku,
            p.name_ar AS product_name, p.is_active AS product_active, v.is_active AS variant_active
       FROM product_variants v JOIN products p ON p.id = v.product_id
      WHERE v.id = ANY($1::int[])`,
    [variantIds]
  );
  if (rows.length !== variantIds.length) throw new HttpError(400, 'unknown_item', 'فيه منتج مش موجود');

  const lines = [];
  let subtotal = 0;
  for (const row of rows) {
    if (!row.product_active || !row.variant_active) {
      throw new HttpError(400, 'inactive_item', `المنتج "${row.product_name}" مش متاح حالياً`);
    }
    const qty = wanted.get(row.id);
    const unit = num(row.price);
    const lineTotal = Math.round(unit * qty * 100) / 100;
    subtotal += lineTotal;
    lines.push({
      variantId: row.id, productId: row.product_id, name: row.product_name,
      size: row.size_ar || '', sku: row.sku || '', unitPrice: unit, qty, lineTotal,
    });
  }
  subtotal = Math.round(subtotal * 100) / 100;

  // المنطقة والفرع / area and the branch that fulfils the order
  let area = null;
  if (areaId) {
    area = await one(`SELECT id, name_ar, fee::float8 AS fee, branch_id FROM areas WHERE id = $1 AND is_active`, [areaId]);
    if (!area) throw new HttpError(400, 'unknown_area', 'المنطقة مش متاحة');
  }
  const branchId = area && area.branch_id ? area.branch_id : null;

  // كود الخصم / coupon
  let discount = 0;
  let appliedCoupon = null;
  const code = couponCode ? String(couponCode).trim().toUpperCase() : '';
  if (code) {
    const coupon = await one(
      `SELECT code, percent, min_subtotal::float8 AS min_subtotal, max_uses, used_count, expires_at, is_active
         FROM coupons WHERE code = $1`,
      [code]
    );
    const usable = coupon && coupon.is_active
      && (!coupon.expires_at || new Date(coupon.expires_at) > new Date())
      && (coupon.max_uses === null || coupon.used_count < coupon.max_uses)
      && subtotal >= num(coupon.min_subtotal);
    if (!usable) throw new HttpError(400, 'bad_coupon', 'كود الخصم غير صالح أو منتهي');
    discount = Math.round(subtotal * (coupon.percent / 100));
    appliedCoupon = coupon.code;
  }

  const fee = deliveryMethod === 'pickup' ? 0 : num(area ? area.fee : 0);
  const total = Math.round((subtotal - discount + fee) * 100) / 100;

  return { lines, subtotal, discount, fee, total, area, branchId, appliedCoupon };
}

// ---------------------------------------------------------------------------
// إنشاء طلب جديد / create an order (no stock movement yet)
// ---------------------------------------------------------------------------
async function createOrder(input, { ip = '' } = {}) {
  const name = str(input.name, { required: true, min: 2, max: 80, field: 'الاسم' });
  const phone = phoneValidator(input.phone);
  const deliveryMethod = oneOf(input.deliveryMethod || 'delivery', ['delivery', 'pickup'], { field: 'طريقة التسليم' });
  const paymentMethod = oneOf(input.paymentMethod, ['cash', 'instapay'], { required: true, field: 'طريقة الدفع' });
  const address = deliveryMethod === 'pickup'
    ? null
    : str(input.address, { required: true, min: 5, max: 300, field: 'العنوان' });
  const notes = str(input.notes, { max: 500, field: 'الملاحظات' });
  const areaId = deliveryMethod === 'pickup' ? null : int(input.areaId, { required: true, min: 1, field: 'المنطقة' });

  const totals = await computeTotals({
    items: input.items, areaId, deliveryMethod, couponCode: input.couponCode,
  });

  return withTransaction(async (q) => {
    // التأكد إن المخزون كفاية في الفرع (من غير خصم) / availability check only
    if (totals.branchId) {
      for (const line of totals.lines) {
        const row = await q(
          `SELECT COALESCE(qty, 0) AS qty FROM stock WHERE variant_id = $1 AND branch_id = $2`,
          [line.variantId, totals.branchId]
        );
        const available = row.length ? num(row[0].qty) : 0;
        if (available < line.qty) {
          throw new HttpError(409, 'out_of_stock',
            `الكمية المتاحة من "${line.name}" أقل من المطلوب (متاح ${available})`);
        }
      }
    }

    const seqRow = await q(`SELECT nextval('order_no_seq') AS seq`);
    const orderNo = orderNoFromSeq(Number(seqRow[0].seq));

    // الطلب بيبدأ "جديد" للكاش أو "مراجعة دفع" للإنستاباي
    const status = paymentMethod === 'instapay' ? 'payment_review' : 'pending';
    const paymentStatus = paymentMethod === 'instapay' ? 'review' : 'unpaid';

    const inserted = await q(
      `INSERT INTO orders (order_no, customer_id, customer_name, customer_phone, area_id, address_ar,
                           branch_id, delivery_method, subtotal, discount, fee, total, coupon_code,
                           payment_method, payment_status, status, notes, created_ip)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       RETURNING id, order_no`,
      [orderNo, input.customerId || null, name, phone, areaId, address, totals.branchId, deliveryMethod,
        totals.subtotal, totals.discount, totals.fee, totals.total, totals.appliedCoupon,
        paymentMethod, paymentStatus, status, notes, ip]
    );
    const orderId = inserted[0].id;

    for (const line of totals.lines) {
      await q(
        `INSERT INTO order_items (order_id, variant_id, product_name, size, sku, unit_price, qty, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [orderId, line.variantId, line.name, line.size, line.sku, line.unitPrice, line.qty, line.lineTotal]
      );
    }

    if (totals.appliedCoupon) {
      await q(`UPDATE coupons SET used_count = used_count + 1 WHERE code = $1`, [totals.appliedCoupon]);
    }

    await q(
      `INSERT INTO order_events (order_id, type, to_status, actor_type, actor_id, actor_name, note)
       VALUES ($1,'created',$2,$3,$4,$5,$6)`,
      [orderId, status, input.customerId ? 'customer' : 'system', input.customerId || null, name, 'تم إنشاء الطلب']
    );

    return { id: orderId, order_no: orderNo, status, total: totals.total, payment_method: paymentMethod };
  });
}

// ---------------------------------------------------------------------------
// خصم المخزون عند تأكيد الموظف / deduct stock when staff confirms
// ---------------------------------------------------------------------------
async function deductStockForOrder(q, order, actorUserId) {
  const items = await q(`SELECT variant_id, product_name, qty FROM order_items WHERE order_id = $1`, [order.id]);
  for (const item of items) {
    if (!item.variant_id || !order.branch_id) continue;
    const updated = await q(
      `UPDATE stock SET qty = qty - $3, updated_at = now()
        WHERE variant_id = $1 AND branch_id = $2 AND qty >= $3
        RETURNING qty`,
      [item.variant_id, order.branch_id, item.qty]
    );
    if (!updated.length) {
      throw new HttpError(409, 'out_of_stock',
        `مخزون "${item.product_name}" مش كفاية في الفرع، عدّل الكمية الأول`);
    }
    await q(
      `INSERT INTO stock_movements (variant_id, branch_id, delta, reason, order_id, actor_user_id, note)
       VALUES ($1,$2,$3,'sale',$4,$5,$6)
       ON CONFLICT DO NOTHING`,
      [item.variant_id, order.branch_id, -item.qty, order.id, actorUserId, `طلب ${order.order_no}`]
    );
  }
  await q(`UPDATE orders SET stock_deducted_at = now() WHERE id = $1 AND stock_deducted_at IS NULL`, [order.id]);
}

// ---------------------------------------------------------------------------
// إرجاع المخزون عند الإلغاء / restore stock when an order is cancelled
// ---------------------------------------------------------------------------
async function restoreStockForOrder(q, order, actorUserId, reason) {
  const rows = await q(
    `SELECT variant_id, branch_id, SUM(delta) AS net
       FROM stock_movements WHERE order_id = $1 GROUP BY variant_id, branch_id`,
    [order.id]
  );
  for (const row of rows) {
    const net = num(row.net);
    if (!net) continue;
    await q(
      `INSERT INTO stock (variant_id, branch_id, qty, updated_at) VALUES ($1,$2,$3,now())
       ON CONFLICT (variant_id, branch_id) DO UPDATE SET qty = stock.qty + $3, updated_at = now()`,
      [row.variant_id, row.branch_id, -net]
    );
    await q(
      `INSERT INTO stock_movements (variant_id, branch_id, delta, reason, order_id, actor_user_id, note)
       VALUES ($1,$2,$3,'cancel',$4,$5,$6)`,
      [row.variant_id, row.branch_id, -net, order.id, actorUserId, reason || 'إلغاء الطلب']
    );
  }
}

// ---------------------------------------------------------------------------
// تغيير حالة الطلب / change an order status
// ---------------------------------------------------------------------------
async function setOrderStatus({ orderId, toStatus, session, note = '', driverId = null, ip = '' }) {
  const target = oneOf(toStatus, STATUSES, { required: true, field: 'الحالة' });

  return withTransaction(async (q) => {
    // قفل الصف عشان اتنين موظفين ميعملوش نفس التغيير في نفس اللحظة
    // lock the row so two staff members cannot change it at the same time
    const rows = await q(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
    const order = rows[0];
    if (!order) throw new HttpError(404, 'not_found', 'الطلب مش موجود');

    const from = order.status;
    if (from === target) return { changed: false, status: from };
    const allowed = TRANSITIONS[from] || [];
    if (!allowed.includes(target)) {
      throw new HttpError(409, 'bad_transition', `مش مسموح تغيير الحالة من "${from}" لـ"${target}"`);
    }

    // المندوب مطلوب قبل الخروج للتوصيل / a driver is required before dispatch
    let driver = driverId ? int(driverId, { min: 1, field: 'المندوب' }) : null;
    if (target === 'out_for_delivery' && !driver && !order.driver_id) {
      throw new HttpError(400, 'driver_required', 'اختار المندوب الأول قبل ما الطلب يخرج للتوصيل');
    }
    if (driver) {
      const exists = await q(`SELECT id FROM drivers WHERE id = $1 AND is_active`, [driver]);
      if (!exists.length) throw new HttpError(400, 'unknown_driver', 'المندوب مش موجود');
    }

    const patch = ['status = $2', 'updated_at = now()'];
    const params = [orderId, target];

    if (target === 'confirmed') {
      // أول تأكيد = خصم المخزون / first confirmation deducts stock
      await deductStockForOrder(q, order, session ? session.userId : null);
    }
    if (target === 'cancelled') {
      await restoreStockForOrder(q, order, session ? session.userId : null, note || 'إلغاء الطلب');
      patch.push(`cancelled_at = now()`, `cancel_reason = $${params.length + 1}`);
      params.push(note || null);
    }
    if (target === 'out_for_delivery') {
      patch.push('locked_at = COALESCE(locked_at, now())');
      if (driver) {
        patch.push(`driver_id = $${params.length + 1}`);
        params.push(driver);
      }
    }
    if (target === 'delivered' && order.payment_method === 'cash') {
      patch.push(`payment_status = 'paid'`);
    }
    if (target === 'delivered' && order.payment_method === 'instapay' && order.payment_status !== 'paid') {
      patch.push(`payment_status = 'paid'`);
    }

    await q(`UPDATE orders SET ${patch.join(', ')} WHERE id = $1`, params);

    await q(
      `INSERT INTO order_events (order_id, type, from_status, to_status, actor_type, actor_id, actor_name, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [orderId, target === 'cancelled' ? 'cancel' : 'status', from, target,
        session ? session.actorType : 'system',
        session ? (session.userId || session.customerId) : null,
        session ? (session.name || session.customerName || session.username || '') : 'النظام',
        note || null]
    );

    return { changed: true, from, status: target };
  });
}

// ---------------------------------------------------------------------------
// تعديل أصناف الطلب / edit order items (only before the lock)
// ---------------------------------------------------------------------------
async function editOrderItems({ orderId, items, session, note = '' }) {
  return withTransaction(async (q) => {
    const rows = await q(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
    const order = rows[0];
    if (!order) throw new HttpError(404, 'not_found', 'الطلب مش موجود');
    if (LOCKED_STATUSES.includes(order.status)) {
      throw new HttpError(409, 'order_locked', 'الطلب مقفول: مينفعش يتعدل بعد ما خرج مع المندوب');
    }

    const before = await q(`SELECT variant_id, qty FROM order_items WHERE order_id = $1`, [orderId]);
    const totals = await computeTotals({
      items, areaId: order.area_id, deliveryMethod: order.delivery_method, couponCode: order.coupon_code,
    });

    // لو المخزون اتخصم بالفعل، بنظبط الفرق / if stock was already deducted, adjust the difference
    if (order.stock_deducted_at && order.branch_id) {
      const oldMap = new Map(before.map((b) => [b.variant_id, num(b.qty)]));
      const newMap = new Map(totals.lines.map((l) => [l.variantId, l.qty]));
      const ids = new Set([...oldMap.keys(), ...newMap.keys()]);
      for (const variantId of ids) {
        const diff = (newMap.get(variantId) || 0) - (oldMap.get(variantId) || 0);
        if (!diff) continue;
        const delta = -diff; // زيادة الكمية = نقص مخزون
        if (delta < 0) {
          const updated = await q(
            `UPDATE stock SET qty = qty + $3, updated_at = now()
              WHERE variant_id = $1 AND branch_id = $2 AND qty + $3 >= 0 RETURNING qty`,
            [variantId, order.branch_id, delta]
          );
          if (!updated.length) throw new HttpError(409, 'out_of_stock', 'مخزون المنتج مش كفاية للتعديل');
        } else {
          await q(
            `UPDATE stock SET qty = qty + $3, updated_at = now() WHERE variant_id = $1 AND branch_id = $2`,
            [variantId, order.branch_id, delta]
          );
        }
        await q(
          `INSERT INTO stock_movements (variant_id, branch_id, delta, reason, order_id, actor_user_id, note)
           VALUES ($1,$2,$3,'adjust',$4,$5,$6)`,
          [variantId, order.branch_id, delta, orderId, session ? session.userId : null, 'تعديل أصناف الطلب']
        );
      }
    }

    await q(`DELETE FROM order_items WHERE order_id = $1`, [orderId]);
    for (const line of totals.lines) {
      await q(
        `INSERT INTO order_items (order_id, variant_id, product_name, size, sku, unit_price, qty, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [orderId, line.variantId, line.name, line.size, line.sku, line.unitPrice, line.qty, line.lineTotal]
      );
    }

    await q(
      `UPDATE orders SET subtotal = $2, discount = $3, fee = $4, total = $5, updated_at = now() WHERE id = $1`,
      [orderId, totals.subtotal, totals.discount, totals.fee, totals.total]
    );

    await q(
      `INSERT INTO order_events (order_id, type, actor_type, actor_id, actor_name, note)
       VALUES ($1,'edit',$2,$3,$4,$5)`,
      [orderId, session ? session.actorType : 'system', session ? session.userId : null,
        session ? (session.name || session.username || '') : 'النظام', note || 'تم تعديل أصناف الطلب']
    );

    return { id: orderId, subtotal: totals.subtotal, discount: totals.discount, fee: totals.fee, total: totals.total };
  });
}

// ---------------------------------------------------------------------------
// قراءة طلب كامل (للعميل والموظف) / read one order with items and events
// ---------------------------------------------------------------------------
async function getOrder(orderId, { q = query } = {}) {
  const rows = await q(
    `SELECT o.*, a.name_ar AS area_name, b.name_ar AS branch_name, d.name_ar AS driver_name, d.phone AS driver_phone
       FROM orders o
       LEFT JOIN areas a ON a.id = o.area_id
       LEFT JOIN branches b ON b.id = o.branch_id
       LEFT JOIN drivers d ON d.id = o.driver_id
      WHERE o.id = $1`,
    [orderId]
  );
  const order = rows[0];
  if (!order) return null;
  const items = await q(
    `SELECT variant_id, product_name, size, sku, unit_price::float8 AS unit_price, qty, line_total::float8 AS line_total
       FROM order_items WHERE order_id = $1 ORDER BY id`,
    [orderId]
  );
  const events = await q(
    `SELECT type, from_status, to_status, actor_name, note, created_at
       FROM order_events WHERE order_id = $1 ORDER BY created_at, id`,
    [orderId]
  );
  return shapeOrder(order, items, events);
}

function shapeOrder(o, items, events) {
  return {
    id: o.id,
    orderNo: o.order_no,
    name: o.customer_name,
    phone: o.customer_phone,
    area: o.area_name || null,
    areaId: o.area_id,
    address: o.address_ar || '',
    branch: o.branch_name || null,
    branchId: o.branch_id,
    deliveryMethod: o.delivery_method,
    subtotal: num(o.subtotal),
    discount: num(o.discount),
    fee: num(o.fee),
    total: num(o.total),
    coupon: o.coupon_code || '',
    payment: o.payment_method,
    paymentStatus: o.payment_status,
    status: o.status,
    driver: o.driver_name || '',
    driverId: o.driver_id,
    driverPhone: o.driver_phone || '',
    notes: o.notes || '',
    locked: !!o.locked_at || LOCKED_STATUSES.includes(o.status),
    stockDeducted: !!o.stock_deducted_at,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    items: (items || []).map((i) => ({
      variantId: i.variant_id, name: i.product_name, size: i.size || '',
      sku: i.sku || '', price: num(i.unit_price), qty: num(i.qty), lineTotal: num(i.line_total),
    })),
    events: (events || []).map((e) => ({
      type: e.type, from: e.from_status, to: e.to_status, by: e.actor_name || '', note: e.note || '', at: e.created_at,
    })),
  };
}

module.exports = {
  STATUSES, TRANSITIONS, LOCKED_STATUSES, CUSTOMER_CANCELLABLE,
  computeTotals, createOrder, setOrderStatus, editOrderItems, getOrder, shapeOrder, restoreStockForOrder,
};
