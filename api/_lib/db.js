'use strict';
// ============================================================================
// طبقة قاعدة البيانات / Database layer
// ----------------------------------------------------------------------------
// - في التشغيل الحقيقي (Vercel) بنستخدم مكتبة pg مع PostgreSQL.
// - في الاختبارات بنستخدم PGlite (PostgreSQL جوه Node) عشان نختبر من غير سيرفر.
// In production we talk to PostgreSQL through `pg`; in tests we use PGlite,
// which is the same database engine running inside Node.
// كل الاستعلامات بتستخدم ?1,$2... يعني مفيش تركيب نصي للقيم (حماية من SQL Injection).
// Every query uses $1,$2... placeholders, so user values are never glued into SQL.
// ============================================================================

const state = { pool: null, lite: null, schemaReady: false };

// لو المتغير ده متظبط يبقى إحنا في وضع الاختبار / if set, we run on PGlite
function useLite() {
  return !!process.env.PGLITE_DIR;
}

// تشغيل PGlite مرة واحدة / open the embedded database once
async function getLite() {
  if (!state.lite) {
    const { PGlite } = await import('@electric-sql/pglite');
    state.lite = new PGlite(process.env.PGLITE_DIR);
    await state.lite.waitReady;
    // نفس اسم السكيما في الاختبار / same schema name in tests
    const schema = process.env.PG_SCHEMA || 'elsafeer';
    await state.lite.query(`CREATE SCHEMA IF NOT EXISTS ${schema}`);
    await state.lite.query(`SET search_path TO ${schema}, public`);
  }
  return state.lite;
}

// تجهيز مجمع الاتصالات / create the connection pool once
function getPool() {
  if (!state.pool) {
    const { Pool } = require('pg');
    const schema = process.env.PG_SCHEMA || 'elsafeer';
    state.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // بنحدد السكيما بتاعتنا من أول اتصال / point every connection at our schema
      options: `-c search_path=${schema},public`,
      // Supabase و معظم مزودي Postgres المجانيين بيحتاجوا SSL
      ssl: process.env.PGSSL === 'off' ? false : { rejectUnauthorized: false },
      max: Number(process.env.PG_POOL_MAX || 1),
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 15000,
    });
    // احتياطي لو المزود تجاهل خيار الاتصال / fallback if the provider ignores the option
    state.pool.on('connect', (client) => {
      client.query(`SET search_path TO ${schema}, public`).catch(() => {});
    });
  }
  return state.pool;
}

// استعلام واحد ويرجع الصفوف / run one statement and return rows
async function query(text, params = []) {
  if (useLite()) {
    const lite = await getLite();
    const res = await lite.query(text, params);
    return res.rows;
  }
  const res = await getPool().query(text, params);
  return res.rows;
}

// صف واحد أو null / first row or null
async function one(text, params = []) {
  const rows = await query(text, params);
  return rows.length ? rows[0] : null;
}

// معاملة (كل حاجة تنجح مع بعض أو تترجع) / run several statements atomically
async function withTransaction(fn) {
  if (useLite()) {
    const lite = await getLite();
    let result;
    await lite.transaction(async (tx) => {
      result = await fn(async (sql, params = []) => (await tx.query(sql, params)).rows);
    });
    return result;
  }
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(async (sql, params = []) => (await client.query(sql, params)).rows);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
    throw err;
  } finally {
    client.release();
  }
}

// تحويل أي رقم جايّ من قاعدة البيانات لرقم حقيقي
// PostgreSQL بيرجع numeric كنص، فبنحوّله هنا عشان الـJSON يطلع أرقام.
// numeric columns come back as strings; this turns them into real numbers.
function num(value) {
  if (value === null || value === undefined) return value;
  const n = Number(value);
  return Number.isFinite(n) ? n : value;
}

module.exports = { query, one, withTransaction, num, useLite };
