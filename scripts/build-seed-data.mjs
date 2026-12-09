// ============================================================================
// تجهيز بيانات البداية / build the seed data
// ----------------------------------------------------------------------------
// بيقرأ المنتجات من ملف الواجهة src/data.js ويحوّلها لملف JSON
// يستخدمه سكربت التهيئة db/seed-data.json.
// Reads the product list from the front-end file src/data.js and writes
// db/seed-data.json, which the seed script then loads into the database.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const source = fs.readFileSync(path.join(root, 'src/data.js'), 'utf8');

// بنشيل كلمة export عشان نقدر ننفّذ الملف جوه sandbox بسيط
const code = source.replace(/export\s+const/g, 'const') + '\nmodule.exports = { products, categories, areas, branches };';
const sandbox = { module: { exports: {} }, console };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const data = sandbox.module.exports;

const payload = {
  branches: data.branches.map((b) => ({ code: b.id, name_ar: b.name, address_ar: b.address, phone: b.phone })),
  areas: data.areas.map((a) => ({ name_ar: a.name, fee: a.fee, eta_minutes: a.minutes, branch_code: a.id })),
  categories: data.categories.map((c, i) => ({ id: c.id, name_ar: c.name, sort: i })),
  products: data.products.map((p) => ({
    name_ar: p.name,
    brand_ar: p.brand,
    category_id: p.cat,
    description_ar: p.desc,
    image_url: p.img,
    size_ar: p.size,
    sku: p.sku,
    barcode: p.barcode,
    price: p.price,
    old_price: p.oldPrice || null,
    stock: p.stock,
  })),
};

fs.mkdirSync(path.join(root, 'db'), { recursive: true });
fs.writeFileSync(path.join(root, 'db/seed-data.json'), JSON.stringify(payload, null, 2), 'utf8');
console.log(`seed data: ${payload.products.length} products, ${payload.areas.length} areas, ${payload.branches.length} branches`);
