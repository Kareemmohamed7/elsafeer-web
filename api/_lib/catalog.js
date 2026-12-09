'use strict';
// ============================================================================
// كتالوج المنتجات / Product catalog
// ----------------------------------------------------------------------------
// هنا كل استعلامات العرض: المنتجات والأحجام والأسعار والمخزون لكل فرع،
// والبحث العربي، والأقسام، والمناطق، والفروع، والتقييمات المنشورة.
// All read queries for the store: products with variants, per-branch stock,
// Arabic search, categories, areas, branches and approved reviews.
// ============================================================================

const { query, one, num } = require('./db');
const { normalizeArabic } = require('./search');

// الأقسام المتاحة / active categories
async function listCategories() {
  return query(
    `SELECT id, name_ar FROM categories WHERE is_active ORDER BY sort, name_ar`
  );
}

// الفروع المتاحة / active branches
async function listBranches() {
  return query(
    `SELECT id, code, name_ar, address_ar, phone FROM branches WHERE is_active ORDER BY sort, id`
  );
}

// مناطق التوصيل / delivery areas with their fee and branch
async function listAreas() {
  const rows = await query(
    `SELECT id, name_ar, fee::float8 AS fee, eta_minutes, branch_id
       FROM areas WHERE is_active ORDER BY sort, id`
  );
  return rows.map((r) => ({ ...r, fee: num(r.fee) }));
}

// شكل المنتج اللي بيرجع للواجهة / the product shape the front-end receives
function shapeProduct(row, variants) {
  const first = variants[0] || {};
  return {
    id: row.id,
    name: row.name_ar,
    brand: row.brand_ar || '',
    cat: row.category_id || '',
    desc: row.description_ar || '',
    img: row.image_url || '/img/ph-box.jpg',
    size: first.size || '',
    sku: first.sku || '',
    barcode: first.barcode || '',
    price: first.price || 0,
    oldPrice: first.oldPrice || null,
    stock: first.stock || 0,
    rating: row.rating === null ? null : num(row.rating),
    reviewCount: num(row.review_count) || 0,
    variants: variants.map((v) => ({
      id: v.id, size: v.size, sku: v.sku, barcode: v.barcode,
      price: v.price, oldPrice: v.oldPrice, stock: v.stock,
    })),
  };
}

// قايمة المنتجات للعميل / product list for the storefront
// branchId: الفرع اللي بنعرض مخزونه (stock of this branch)
// q: كلمة البحث، cat: القسم، sort: الترتيب
async function listProducts({ branchId, q = '', cat = '', sort = 'popular', includeInactive = false } = {}) {
  const norm = normalizeArabic(q);
  const params = [];
  const where = [];

  if (!includeInactive) where.push('p.is_active');
  if (cat) {
    params.push(cat);
    where.push(`p.category_id = $${params.length}`);
  }
  if (norm) {
    params.push(`%${norm}%`, q.trim(), q.trim());
    const idx = params.length;
    // بحث بالاسم أو البراند أو الكود أو الباركود / match name, brand, sku or barcode
    where.push(`(p.search_norm LIKE $${idx - 2} OR lower(v.sku) = lower($${idx - 1}) OR v.barcode = $${idx})`);
  }

  const orderBy = {
    'price-asc': 'min_price ASC',
    'price-desc': 'min_price DESC',
    name: 'p.name_ar ASC',
    popular: 'p.id ASC',
  }[sort] || 'p.id ASC';

  const rows = await query(
    `SELECT p.id, p.name_ar, p.brand_ar, p.category_id, p.description_ar, p.image_url,
            (SELECT round(avg(r.rating)::numeric, 1) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating,
            (SELECT count(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS review_count,
            MIN(v.price)::float8 AS min_price
       FROM products p
       JOIN product_variants v ON v.product_id = p.id AND v.is_active
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      GROUP BY p.id
      ORDER BY ${orderBy}`,
    params
  );

  if (!rows.length) return [];

  // نجيب الأحجام والمخزون لكل المنتجات مرة واحدة / fetch variants in one query
  const ids = rows.map((r) => r.id);
  const variantRows = await query(
    `SELECT v.id, v.product_id, v.size_ar, v.sku, v.barcode, v.price::float8 AS price,
            v.old_price::float8 AS old_price,
            COALESCE((SELECT sum(s.qty) FROM stock s
                       WHERE s.variant_id = v.id AND ($1::int IS NULL OR s.branch_id = $1)), 0) AS qty
       FROM product_variants v
      WHERE v.is_active AND v.product_id = ANY($2::int[])
      ORDER BY v.id`,
    [branchId || null, ids]
  );

  const byProduct = new Map();
  for (const v of variantRows) {
    if (!byProduct.has(v.product_id)) byProduct.set(v.product_id, []);
    byProduct.get(v.product_id).push({
      id: v.id, size: v.size_ar || '', sku: v.sku || '', barcode: v.barcode || '',
      price: num(v.price), oldPrice: v.old_price === null ? null : num(v.old_price),
      stock: num(v.qty) || 0,
    });
  }

  return rows.map((r) => shapeProduct(r, byProduct.get(r.id) || []));
}

// منتج واحد / one product with variants and reviews
async function getProduct(productId, branchId) {
  const row = await one(
    `SELECT p.id, p.name_ar, p.brand_ar, p.category_id, p.description_ar, p.image_url,
            (SELECT round(avg(r.rating)::numeric, 1) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating,
            (SELECT count(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS review_count
       FROM products p WHERE p.id = $1 AND p.is_active`,
    [productId]
  );
  if (!row) return null;
  const variants = await query(
    `SELECT v.id, v.size_ar, v.sku, v.barcode, v.price::float8 AS price,
            v.old_price::float8 AS old_price,
            COALESCE((SELECT sum(s.qty) FROM stock s
                       WHERE s.variant_id = v.id AND ($2::int IS NULL OR s.branch_id = $2)), 0) AS qty
       FROM product_variants v
      WHERE v.product_id = $1 AND v.is_active ORDER BY v.id`,
    [productId, branchId || null]
  );
  const product = shapeProduct(row, variants.map((v) => ({
    id: v.id, size: v.size_ar || '', sku: v.sku || '', barcode: v.barcode || '',
    price: num(v.price), oldPrice: v.old_price === null ? null : num(v.old_price),
    stock: num(v.qty) || 0,
  })));
  product.reviews = await listReviews(productId);
  return product;
}

// التقييمات المنشورة لمنتج / approved reviews of one product
async function listReviews(productId) {
  const rows = await query(
    `SELECT id, name, rating, body, created_at
       FROM reviews WHERE product_id = $1 AND status = 'approved'
      ORDER BY created_at DESC LIMIT 50`,
    [productId]
  );
  return rows.map((r) => ({ id: r.id, name: r.name, rating: r.rating, body: r.body || '', date: r.created_at }));
}

// إعدادات المتجر العامة / public store settings
async function publicSettings() {
  const rows = await query(`SELECT key, value FROM settings`);
  const out = {};
  for (const r of rows) {
    if (r.key.startsWith('public.')) out[r.key.slice(7)] = r.value;
  }
  return out;
}

module.exports = { listCategories, listBranches, listAreas, listProducts, getProduct, listReviews, publicSettings };
