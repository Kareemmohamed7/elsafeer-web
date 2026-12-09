'use strict';
// ============================================================================
// الدخول والجلسات والـ2FA / Authentication, sessions and two-factor codes
// ----------------------------------------------------------------------------
// - الباسورد بيتخزن مشفّر بـ scrypt (مش نص عادي، ومش ممكن يتفك).
// - الجلسة توكن عشوائي، بنخزن الهاش بتاعه بس، وبيتبعت في كوكي HttpOnly.
// - الأدمن والمالك لهم 2FA (كود 6 أرقام من Google Authenticator).
// Passwords are hashed with scrypt. Sessions are random tokens whose hash we
// store, sent as an HttpOnly cookie. Staff can turn on TOTP two-factor.
// ============================================================================

const crypto = require('crypto');
const { query, one } = require('./db');
const { HttpError, parseCookies, buildCookie } = require('./http');

const SESSION_COOKIE = 'es_session';
const SESSION_HOURS_STAFF = 12;   // مدة جلسة الموظف (hours)
const SESSION_HOURS_CUSTOMER = 24 * 30; // مدة جلسة العميل (hours)

// ---------------------------------------------------------------------------
// تشفير الباسورد / password hashing
// scrypt بطيء بالقصد عشان تخمين الباسورد يبقى صعب.
// ---------------------------------------------------------------------------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const N = 16384, r = 8, p = 1;
  const hash = crypto.scryptSync(String(password), salt, 32, { N, r, p }).toString('hex');
  return `scrypt$${N}$${r}$${p}$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = Number(parts[1]), r = Number(parts[2]), p = Number(parts[3]);
  const salt = parts[4];
  const expected = Buffer.from(parts[5], 'hex');
  let actual;
  try {
    actual = crypto.scryptSync(String(password), salt, expected.length, { N, r, p });
  } catch (_) {
    return false;
  }
  // مقارنة ثابتة الوقت / constant-time compare
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// ---------------------------------------------------------------------------
// تشفير سر الـ2FA / encrypt the TOTP secret at rest (AES-256-GCM)
// ---------------------------------------------------------------------------
function appKey() {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 24) {
    throw new HttpError(500, 'config_error', 'إعداد السيرفر ناقص (APP_SECRET)');
  }
  return crypto.scryptSync(secret, 'elsafeer-totp-salt', 32);
}

function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', appKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64')}.${tag.toString('base64')}.${enc.toString('base64')}`;
}

function decryptSecret(payload) {
  const [version, ivB64, tagB64, dataB64] = String(payload).split('.');
  if (version !== 'v1') throw new HttpError(500, 'config_error', 'سر الـ2FA غير صالح');
  const decipher = crypto.createDecipheriv('aes-256-gcm', appKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
}

// ---------------------------------------------------------------------------
// TOTP (كود Google Authenticator) / time-based one-time passwords
// ---------------------------------------------------------------------------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(str) {
  const clean = String(str).toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, value = 0;
  const out = [];
  for (const char of clean) {
    const idx = B32.indexOf(char);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20));
}

// الكود بيتغير كل 30 ثانية / a new code every 30 seconds
function totpCode(secret, counter) {
  const key = base32Decode(secret);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter % 0x100000000, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

// التحقق مع سماحية ±30 ثانية للساعة اللي مش مظبوطة
// verify with a one-step window for clock drift
function verifyTotp(secret, code, now = Date.now()) {
  const clean = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const counter = Math.floor(now / 1000 / 30);
  for (const drift of [-1, 0, 1]) {
    if (totpCode(secret, counter + drift) === clean) return true;
  }
  return false;
}

// لينك التهيئة اللي بيتقرأ بـQR / otpauth URI for the authenticator app
function totpUri(secret, label, issuer = 'EL SAFEER') {
  const enc = encodeURIComponent;
  return `otpauth://totp/${enc(issuer)}:${enc(label)}?secret=${secret}&issuer=${enc(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

// ---------------------------------------------------------------------------
// الجلسات / sessions
// ---------------------------------------------------------------------------
function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

// إنشاء جلسة جديدة وبناء الكوكي / create a session row and its cookie
async function createSession({ actorType, userId = null, customerId = null, ip = '', userAgent = '', req }) {
  const token = randomToken();
  const hours = actorType === 'customer' ? SESSION_HOURS_CUSTOMER : SESSION_HOURS_STAFF;
  const expires = new Date(Date.now() + hours * 3600 * 1000);
  await query(
    `INSERT INTO sessions (id, actor_type, user_id, customer_id, expires_at, last_seen_at, ip, user_agent)
     VALUES ($1,$2,$3,$4,$5,now(),$6,$7)`,
    [sha256(token), actorType, userId, customerId, expires.toISOString(), ip, String(userAgent || '').slice(0, 300)]
  );
  const secure = isHttps(req);
  const cookie = buildCookie(SESSION_COOKIE, token, { maxAge: hours * 3600, secure });
  return { token, cookie };
}

// Vercel دايمًا HTTPS، لكن محليًا (اختبار) ممكن يكون HTTP
function isHttps(req) {
  if (process.env.ALLOW_INSECURE_COOKIES === '1') return false;
  const proto = req && req.headers ? req.headers['x-forwarded-proto'] : '';
  if (proto) return String(proto).split(',')[0].trim() === 'https';
  return process.env.NODE_ENV === 'production';
}

// قراءة الجلسة من الكوكي / read the current session from the cookie
async function getSession(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const row = await one(
    `SELECT s.id, s.actor_type, s.user_id, s.customer_id, s.expires_at,
            u.username, u.name_ar AS user_name, u.role, u.is_active AS user_active, u.totp_enabled,
            c.phone AS customer_phone, c.name_ar AS customer_name, c.is_active AS customer_active
       FROM sessions s
       LEFT JOIN users u ON u.id = s.user_id
       LEFT JOIN customers c ON c.id = s.customer_id
      WHERE s.id = $1 AND s.expires_at > now()`,
    [sha256(token)]
  );
  if (!row) return null;
  if (row.actor_type === 'user' && (!row.user_active || !row.username)) return null;
  if (row.actor_type === 'customer' && (!row.customer_active || !row.customer_phone)) return null;
  return {
    actorType: row.actor_type,
    userId: row.user_id,
    customerId: row.customer_id,
    username: row.username,
    name: row.user_name,
    role: row.role,
    phone: row.customer_phone,
    customerName: row.customer_name,
    totpEnabled: !!row.totp_enabled,
    tokenHash: row.id,
  };
}

// إنهاء الجلسة / end the session
async function destroySession(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (token) await query('DELETE FROM sessions WHERE id = $1', [sha256(token)]);
  return buildCookie(SESSION_COOKIE, '', { maxAge: 0, secure: isHttps(req) });
}

// لازم يكون داخل بحساب موظف بالصلاحية المطلوبة
// require a signed-in staff account, optionally with one of the given roles
function requireStaff(session, roles = ['owner', 'admin', 'staff']) {
  if (!session || session.actorType !== 'user') {
    throw new HttpError(401, 'unauthorized', 'لازم تسجيل دخول');
  }
  if (!roles.includes(session.role)) {
    throw new HttpError(403, 'forbidden', 'مش عندك صلاحية للعملية دي');
  }
  return session;
}

function requireCustomer(session) {
  if (!session || session.actorType !== 'customer') {
    throw new HttpError(401, 'unauthorized', 'لازم تسجيل دخول كعميل');
  }
  return session;
}

// تسجيل أي عملية مهمة / record an admin action in the audit log
async function audit({ session, action, entity, entityId, detail, ip }) {
  await query(
    `INSERT INTO audit_log (actor_type, actor_id, action, entity, entity_id, detail, ip)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      session ? session.actorType : 'system',
      session ? (session.userId || session.customerId) : null,
      action, entity || null, entityId ? String(entityId) : null,
      detail ? JSON.stringify(detail) : null, ip || null,
    ]
  );
}

module.exports = {
  SESSION_COOKIE,
  hashPassword, verifyPassword,
  encryptSecret, decryptSecret,
  generateTotpSecret, verifyTotp, totpUri,
  createSession, getSession, destroySession,
  requireStaff, requireCustomer, audit,
  sha256, randomToken, isHttps,
};
