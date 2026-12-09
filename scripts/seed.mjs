// ============================================================================
// تهيئة قاعدة البيانات / database seed
// ----------------------------------------------------------------------------
// بينشئ الجداول (db/schema.sql) وبيحط البيانات الأساسية:
// الفروع، مناطق التوصيل، الأقسام، المنتجات بأسعارها وباركودها ومخزونها،
// أكواد الخصم، المندوبين، حساب المالك، وإعدادات المتجر.
// Creates the tables and fills the starter data: branches, delivery areas,
// categories, products with prices/barcodes/stock, coupons, drivers, the
// owner account and the store settings.
// التشغيل: node scripts/seed.mjs   (بيقرأ DATABASE_URL أو PGLITE_DIR)
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const db = require('../api/_lib/db.js');
const { hashPassword } = require('../api/_lib/auth.js');
const { normalizeArabic } = require('../api/_lib/search.js');

const root = path.resolve(new URL('..', import.meta.url).pathname);
const schemaSql = fs.readFileSync(path.join(root, 'db/schema.sql'), 'utf8');
const seedData = JSON.parse(fs.readFileSync(path.join(root, 'db/seed-data.json'), 'utf8'));

// تنفيذ ملف الـschema كله مرة واحدة / run the whole schema file
async function applySchema() {
  // بنشيل سطور التعليقات الأول، وبعدين بنقسم الملف على الفاصلة المنقوطة
  // عشان كل أمر يتنفذ لوحده.
  // Drop full-line comments first, then split on the semicolons that end each statement.
  const clean = schemaSql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  const statements = clean
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const statement of statements) {
    await db.query(statement);
  }
}

async function seed() {
  await applySchema();
  console.log('schema ok');

  // الفروع / branches
  for (const [index, branch] of seedData.branches.entries()) {
    await db.query(
      `INSERT INTO branches (code, name_ar, address_ar, phone, sort)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (code) DO UPDATE SET name_ar = $2, address_ar = $3, phone = $4`,
      [branch.code, branch.name_ar, branch.address_ar, branch.phone, index]
    );
  }
  const branches = await db.query('SELECT id, code FROM branches');
  const branchIdByCode = Object.fromEntries(branches.map((b) => [b.code, b.id]));

  // الأقسام / categories
  for (const category of seedData.categories) {
    await db.query(
      `INSERT INTO categories (id, name_ar, sort) VALUES ($1,$2,$3)
       ON CONFLICT (id) DO UPDATE SET name_ar = $2, sort = $3`,
      [category.id, category.name_ar, category.sort]
    );
  }

  // مناطق التوصيل / delivery areas
  for (const [index, area] of seedData.areas.entries()) {
    await db.query(
      `INSERT INTO areas (name_ar, fee, eta_minutes, branch_id, sort)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (name_ar) DO UPDATE SET fee = $2, eta_minutes = $3, branch_id = $4`,
      [area.name_ar, area.fee, area.eta_minutes, branchIdByCode[area.branch_code] || null, index]
    );
  }

  // المنتجات وأحجامها ومخزونها / products, variants and stock
  let productCount = 0;
  for (const product of seedData.products) {
    const existing = await db.query('SELECT id FROM products WHERE search_norm = $1 LIMIT 1', [
      normalizeArabic(`${product.name_ar} ${product.brand_ar || ''}`),
    ]);
    let productId;
    if (existing.length) {
      productId = existing[0].id;
    } else {
      const inserted = await db.query(
        `INSERT INTO products (name_ar, brand_ar, category_id, description_ar, image_url, search_norm)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [product.name_ar, product.brand_ar, product.category_id, product.description_ar,
          product.image_url, normalizeArabic(`${product.name_ar} ${product.brand_ar || ''}`)]
      );
      productId = inserted[0].id;
      productCount += 1;
    }

    const variant = await db.query('SELECT id FROM product_variants WHERE sku = $1 OR barcode = $2 LIMIT 1',
      [product.sku, product.barcode]);
    let variantId;
    if (variant.length) {
      variantId = variant[0].id;
      await db.query('UPDATE product_variants SET price = $2, old_price = $3, size_ar = $4 WHERE id = $1',
        [variantId, product.price, product.old_price, product.size_ar]);
    } else {
      const inserted = await db.query(
        `INSERT INTO product_variants (product_id, size_ar, sku, barcode, price, old_price)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [productId, product.size_ar, product.sku, product.barcode, product.price, product.old_price]
      );
      variantId = inserted[0].id;
    }

    for (const [code, qty] of Object.entries(product.stock || {})) {
      const branchId = branchIdByCode[code];
      if (!branchId) continue;
      await db.query(
        `INSERT INTO stock (variant_id, branch_id, qty, reorder_level)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (variant_id, branch_id) DO UPDATE SET qty = $3`,
        [variantId, branchId, qty, 10]
      );
    }
  }
  console.log(`products inserted: ${productCount} (existing products kept)`);

  // أكواد الخصم / coupons
  await db.query(
    `INSERT INTO coupons (code, percent, min_subtotal, is_active)
     VALUES ('SAFEER10', 10, 0, true) ON CONFLICT (code) DO NOTHING`
  );

  // المندوبين / drivers
  const drivers = [
    ['محمد عبد الله', '01000000011', 'shibin'],
    ['إسلام رجب', '01000000012', 'menouf'],
  ];
  for (const [name, phone, branchCode] of drivers) {
    const exists = await db.query('SELECT id FROM drivers WHERE name_ar = $1', [name]);
    if (!exists.length) {
      await db.query('INSERT INTO drivers (name_ar, phone, branch_id) VALUES ($1,$2,$3)',
        [name, phone, branchIdByCode[branchCode] || null]);
    }
  }

  // حساب المالك / the owner account
  const ownerUsername = process.env.OWNER_USERNAME || 'kareem';
  const ownerPassword = process.env.OWNER_PASSWORD;
  const ownerExists = await db.query('SELECT id FROM users WHERE username = $1', [ownerUsername]);
  if (!ownerExists.length) {
    if (!ownerPassword) {
      console.log('⚠️  OWNER_PASSWORD مش متظبط، فمفيش حساب مالك اتضاف');
    } else {
      await db.query(
        `INSERT INTO users (username, name_ar, role, password_hash) VALUES ($1,$2,'owner',$3)`,
        [ownerUsername, 'كريم محمد', hashPassword(ownerPassword)]
      );
      console.log(`owner account created: ${ownerUsername}`);
    }
  } else if (ownerPassword && process.env.RESET_OWNER_PASSWORD === '1') {
    await db.query('UPDATE users SET password_hash = $2, failed_attempts = 0, locked_until = NULL WHERE username = $1',
      [ownerUsername, hashPassword(ownerPassword)]);
    console.log('owner password updated');
  }

  // إعدادات المتجر / store settings
  const settings = {
    'public.store_name': 'السفير',
    'public.phone': '01000000000',
    'public.whatsapp': '201000000000',
    'public.address': 'شبين الكوم - المنوفية',
    'public.instapay': 'elsafeer@instapay',
    'public.currency': 'ج.م',
  };
  for (const [key, value] of Object.entries(settings)) {
    await db.query(
      `INSERT INTO settings (key, value) VALUES ($1,$2)
       ON CONFLICT (key) DO NOTHING`,
      [key, JSON.stringify(value)]
    );
  }

  const counts = await db.query(
    `SELECT (SELECT count(*) FROM products) AS products,
            (SELECT count(*) FROM product_variants) AS variants,
            (SELECT count(*) FROM stock) AS stock_rows,
            (SELECT count(*) FROM areas) AS areas`
  );
  console.log('done:', JSON.stringify(counts[0]));
}

export { seed };

// بيتشغل لو الملف اتنادى مباشرة / runs only when called directly
if (process.argv[1] && process.argv[1].endsWith('seed.mjs')) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('seed failed:', err);
      process.exit(1);
    });
}
