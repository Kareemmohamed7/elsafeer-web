-- ============================================================================
-- EL SAFEER — قاعدة البيانات (PostgreSQL)
-- EL SAFEER database schema (PostgreSQL).
-- كل جدول وكل عمود مكتوب تحته شرح بسيط: هو إيه وبيسجل إيه.
-- Every table and column below has a short comment: what it is and what it stores.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- الفروع / Branches
-- كل فرع من فروع المحل، ولكل فرع مخزون منفصل.
-- One row per shop branch; each branch keeps its own stock.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branches (
  id          serial PRIMARY KEY,
  code        text NOT NULL UNIQUE,          -- كود ثابت للفرع مثل shibin / menouf (used by code, never changes)
  name_ar     text NOT NULL,                 -- اسم الفرع بالعربي (branch name in Arabic)
  address_ar  text,                          -- عنوان الفرع (branch address)
  phone       text,                          -- تليفون الفرع (branch phone)
  is_active   boolean NOT NULL DEFAULT true, -- لو false الفرع مقفول ومش بيظهر للعميل (false = hidden from customers)
  sort        integer NOT NULL DEFAULT 0,    -- ترتيب الظهور (display order)
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- مناطق التوصيل / Delivery areas
-- سعر التوصيل ووقت التوصيل لكل منطقة، وكل منطقة مرتبطة بفرع بيخدمها.
-- Delivery fee and ETA per area; each area is served by one branch.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS areas (
  id            serial PRIMARY KEY,
  name_ar       text NOT NULL UNIQUE,             -- اسم المنطقة (area name)
  fee           numeric(10,2) NOT NULL DEFAULT 0 CHECK (fee >= 0), -- رسوم التوصيل (delivery fee)
  eta_minutes   integer CHECK (eta_minutes IS NULL OR eta_minutes >= 0), -- وقت التوصيل المتوقع بالدقايق (ETA in minutes)
  branch_id     integer REFERENCES branches(id),  -- الفرع اللي بيخدم المنطقة (branch serving this area)
  is_active     boolean NOT NULL DEFAULT true,    -- متاح للطلب ولا لأ (available for ordering)
  sort          integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- الأقسام / Categories
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id        text PRIMARY KEY,               -- كود القسم مثل wash / dish (slug used in URLs)
  name_ar   text NOT NULL,                  -- اسم القسم (category name)
  sort      integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

-- ---------------------------------------------------------------------------
-- المنتجات / Products
-- المنتج نفسه (الاسم والبراند والوصف)، والأحجام والأسعار بتتسجل في product_variants.
-- The product itself; sizes and prices live in product_variants.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id            serial PRIMARY KEY,
  name_ar       text NOT NULL,                      -- اسم المنتج (product name)
  brand_ar      text,                               -- البراند (brand)
  category_id   text REFERENCES categories(id),     -- القسم (category)
  description_ar text,                              -- الوصف (description)
  image_url     text,                               -- مسار الصورة (image path or URL)
  search_norm   text NOT NULL DEFAULT '',           -- نسخة مطبّعة للاسم والبراند للبحث العربي (normalised text for Arabic search)
  is_active     boolean NOT NULL DEFAULT true,      -- ظاهر في المتجر ولا لأ (visible in the store)
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_search_idx ON products (search_norm);
CREATE INDEX IF NOT EXISTS products_cat_idx ON products (category_id);

-- ---------------------------------------------------------------------------
-- أحجام المنتجات / Product variants (كل حجم = باركود وسعر خاص)
-- كل حجم/عبوة لمنتج، وله باركود فريد وسعر، زي ما اتأكد في ملف المتطلبات.
-- One row per size/pack of a product, with its own unique barcode and price.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_variants (
  id          serial PRIMARY KEY,
  product_id  integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size_ar     text,                                  -- الحجم مثل "500 مل" (size label)
  sku         text UNIQUE,                           -- كود داخلي للمتجر (internal SKU)
  barcode     text UNIQUE,                           -- الباركود، فريد لكل حجم (unique barcode per variant)
  price       numeric(10,2) NOT NULL CHECK (price >= 0),      -- سعر البيع (selling price)
  old_price   numeric(10,2) CHECK (old_price IS NULL OR old_price >= 0), -- السعر قبل الخصم (compare-at price)
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS variants_product_idx ON product_variants (product_id);

-- ---------------------------------------------------------------------------
-- المخزون / Stock per branch
-- كمية كل حجم في كل فرع، وحد التنبيه لما المخزون يقل.
-- Quantity of each variant in each branch, plus the low-stock reorder level.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stock (
  variant_id    integer NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  branch_id     integer NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  qty           integer NOT NULL DEFAULT 0 CHECK (qty >= 0),  -- الكمية المتاحة (available quantity)
  reorder_level integer NOT NULL DEFAULT 10 CHECK (reorder_level >= 0), -- حد التنبيه (low-stock threshold)
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (variant_id, branch_id)
);

-- ---------------------------------------------------------------------------
-- حركات المخزون / Stock movements (سجل كل زيادة أو نقص)
-- كل تغيير في المخزون بيتسجل هنا: بيع، إلغاء، جرد، استيراد.
-- Every stock change is logged here: sale, cancel, adjustment, import.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stock_movements (
  id             bigserial PRIMARY KEY,
  variant_id     integer NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  branch_id      integer NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  delta          integer NOT NULL,                 -- + زيادة / - نقص (positive = added, negative = removed)
  reason         text NOT NULL CHECK (reason IN ('sale','cancel','adjust','import','receive')),
  order_id       bigint,                           -- الطلب المرتبط لو الحركة بسبب طلب (related order, if any)
  actor_user_id  integer,                          -- الموظف اللي عمل الحركة (staff member who did it)
  note           text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_movements_variant_idx ON stock_movements (variant_id, created_at DESC);
-- يمنع خصم مخزون نفس الطلب مرتين / prevents deducting the same order twice
CREATE UNIQUE INDEX IF NOT EXISTS stock_movements_sale_once
  ON stock_movements (order_id, variant_id) WHERE reason = 'sale';

-- ---------------------------------------------------------------------------
-- مستخدمو اللوحة / Staff accounts (owner, admin, staff)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id              serial PRIMARY KEY,
  username        text NOT NULL UNIQUE,            -- اسم الدخول (login name)
  name_ar         text,                            -- الاسم الظاهر (display name)
  role            text NOT NULL CHECK (role IN ('owner','admin','staff')), -- الصلاحية (permission level)
  password_hash   text NOT NULL,                   -- الباسورد مشفّر (scrypt hash, never the plain password)
  totp_secret_enc text,                            -- سر الـ2FA مشفّر (encrypted TOTP secret)
  totp_enabled    boolean NOT NULL DEFAULT false,  -- الـ2FA مفعّل ولا لأ (two-factor enabled)
  is_active       boolean NOT NULL DEFAULT true,   -- الحساب شغال ولا موقوف (account active)
  last_login_at   timestamptz,
  failed_attempts integer NOT NULL DEFAULT 0,      -- محاولات دخول غلط متتالية (consecutive failed logins)
  locked_until    timestamptz,                     -- مقفول لحد وقت معين بعد محاولات غلط (temporary lock)
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- المندوبين / Delivery drivers (تابعين للمحل)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS drivers (
  id         serial PRIMARY KEY,
  name_ar    text NOT NULL,
  phone      text,
  branch_id  integer REFERENCES branches(id),
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- العملاء / Customers (حساب اختياري، الطلب كضيف مسموح)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id            serial PRIMARY KEY,
  phone         text NOT NULL UNIQUE,           -- الموبايل، وهو اسم الدخول (phone number, used as login)
  name_ar       text,
  password_hash text,                            -- ممكن يكون فاضي لو الحساب اتعمل من غير باسورد (nullable)
  is_active     boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- الجلسات / Sessions (كوكي دخول آمن)
-- بنخزن هاش التوكن بس، مش التوكن نفسه.
-- We store only a hash of the session token, never the token itself.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  id           text PRIMARY KEY,                 -- هاش التوكن (sha256 of the token)
  actor_type   text NOT NULL CHECK (actor_type IN ('user','customer')),
  user_id      integer REFERENCES users(id) ON DELETE CASCADE,
  customer_id  integer REFERENCES customers(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,             -- انتهاء الجلسة (session expiry)
  last_seen_at timestamptz,
  ip           text,
  user_agent   text
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions (expires_at);

-- ---------------------------------------------------------------------------
-- عناوين العملاء / Customer addresses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS addresses (
  id          serial PRIMARY KEY,
  customer_id integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  label       text,
  area_id     integer REFERENCES areas(id),
  address_ar  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- أكواد الخصم / Coupons
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coupons (
  code         text PRIMARY KEY,                 -- الكود بحروف كبيرة (upper-case code)
  percent      integer NOT NULL CHECK (percent BETWEEN 0 AND 100), -- نسبة الخصم (discount percent)
  min_subtotal numeric(10,2) NOT NULL DEFAULT 0, -- أقل مبلغ للتفعيل (minimum subtotal)
  max_uses     integer,                          -- أقصى عدد استخدامات، فاضي = مفتوح (null = unlimited)
  used_count   integer NOT NULL DEFAULT 0,
  expires_at   timestamptz,
  is_active    boolean NOT NULL DEFAULT true
);

-- ---------------------------------------------------------------------------
-- الطلبات / Orders
-- ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS order_no_seq START 1;
CREATE TABLE IF NOT EXISTS orders (
  id             bigserial PRIMARY KEY,
  order_no       text NOT NULL UNIQUE,            -- رقم الطلب اللي العميل بيشوفه مثل ES-2026-0001 (customer-facing number)
  customer_id    integer REFERENCES customers(id) ON DELETE SET NULL, -- لو العميل داخل بحساب (null for guests)
  customer_name  text NOT NULL,
  customer_phone text NOT NULL,
  area_id        integer REFERENCES areas(id),
  address_ar     text,                            -- عنوان التوصيل (delivery address)
  branch_id      integer REFERENCES branches(id), -- الفرع اللي بيجهّز الطلب (branch fulfilling it)
  delivery_method text NOT NULL DEFAULT 'delivery' CHECK (delivery_method IN ('delivery','pickup')),
  subtotal       numeric(10,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount       numeric(10,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  fee            numeric(10,2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  total          numeric(10,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  coupon_code    text,
  payment_method text NOT NULL CHECK (payment_method IN ('cash','instapay')), -- كاش أو إنستاباي بس (cash or InstaPay only)
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','review','paid')),
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN
                   ('whatsapp','pending','confirmed','preparing','out_for_delivery','delivered','cancelled','payment_review')),
  driver_id      integer REFERENCES drivers(id) ON DELETE SET NULL,
  notes          text,                            -- ملاحظات العميل (customer notes)
  stock_deducted_at timestamptz,                  -- وقت خصم المخزون = وقت تأكيد الموظف (set when staff confirmed)
  locked_at      timestamptz,                     -- وقت قفل الطلب = خروجه مع المندوب (set when it left with a driver)
  cancelled_at   timestamptz,
  cancel_reason  text,
  created_ip     text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS orders_phone_idx ON orders (customer_phone);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders (customer_id);

-- ---------------------------------------------------------------------------
-- أصناف الطلب / Order items (بنخزن نسخة من الاسم والسعر وقت الطلب)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id           bigserial PRIMARY KEY,
  order_id     bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id   integer REFERENCES product_variants(id),
  product_name text NOT NULL,                    -- اسم المنتج وقت الطلب (name snapshot)
  size         text,                             -- الحجم وقت الطلب (size snapshot)
  sku          text,
  unit_price   numeric(10,2) NOT NULL CHECK (unit_price >= 0), -- السعر وقت الطلب (price snapshot)
  qty          integer NOT NULL CHECK (qty > 0),
  line_total   numeric(10,2) NOT NULL CHECK (line_total >= 0)
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);

-- ---------------------------------------------------------------------------
-- سجل أحداث الطلب / Order events (تغيير الحالة، تعديل، إلغاء، مندوب)
-- كل حاجة بتحصل للطلب بتتسجل هنا مع مين عملها.
-- Every change to an order is logged here with who did it.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_events (
  id         bigserial PRIMARY KEY,
  order_id   bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  type       text NOT NULL,                      -- created / status / edit / cancel / payment / driver
  from_status text,
  to_status   text,
  actor_type text,                               -- customer / user / system
  actor_id   integer,
  actor_name text,
  note       text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_events_order_idx ON order_events (order_id, created_at);

-- ---------------------------------------------------------------------------
-- التقييمات / Reviews (بتتنشر بعد موافقة الأدمن)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
  id           serial PRIMARY KEY,
  product_id   integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  customer_id  integer REFERENCES customers(id) ON DELETE SET NULL,
  name         text NOT NULL,
  phone        text,
  rating       integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body         text,
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  moderated_by integer REFERENCES users(id),
  moderated_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reviews_product_idx ON reviews (product_id, status);

-- ---------------------------------------------------------------------------
-- إعدادات المتجر / Store settings (key/value)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- سجل التغييرات الأمني / Audit log
-- مين عمل إيه وامتى، لأي عملية مهمة على اللوحة.
-- Who did what and when, for every important admin action.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
  id         bigserial PRIMARY KEY,
  actor_type text,
  actor_id   integer,
  action     text NOT NULL,
  entity     text,
  entity_id  text,
  detail     jsonb,
  ip         text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_created_idx ON audit_log (created_at DESC);

-- ---------------------------------------------------------------------------
-- محاولات الدخول / Login attempts (حماية من التخمين)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS login_attempts (
  id         bigserial PRIMARY KEY,
  identifier text,
  ip         text,
  success    boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_idx ON login_attempts (identifier, created_at DESC);
