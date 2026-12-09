'use strict';
// ============================================================================
// التحقق من المدخلات / Input validation
// ----------------------------------------------------------------------------
// كل قيمة جاية من المستخدم بتعدي من هنا قبل ما تلمس قاعدة البيانات.
// كل دالة بترجع القيمة بعد التنظيف، ولو القيمة غلط بترمي خطأ 400 برسالة عربية.
// Every value from the user passes through here before it reaches the database.
// ============================================================================

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
    this.code = 'invalid_input';
  }
}

function fail(message) {
  throw new ValidationError(message);
}

// نص / text
function str(value, { min = 0, max = 500, required = false, field = 'الحقل' } = {}) {
  if (value === undefined || value === null) {
    if (required) fail(`${field} مطلوب`);
    return null;
  }
  const text = String(value).trim();
  if (!text.length) {
    if (required) fail(`${field} مطلوب`);
    return null;
  }
  if (text.length < min) fail(`${field} قصير جداً`);
  if (text.length > max) fail(`${field} طويل جداً (أقصى ${max} حرف)`);
  return text;
}

// رقم صحيح / integer
function int(value, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER, required = false, field = 'الرقم' } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail(`${field} مطلوب`);
    return null;
  }
  const n = Number(value);
  if (!Number.isInteger(n)) fail(`${field} لازم يكون رقم صحيح`);
  if (n < min || n > max) fail(`${field} لازم يكون بين ${min} و ${max}`);
  return n;
}

// رقم عشري (سعر) / decimal
function money(value, { min = 0, max = 10000000, required = false, field = 'المبلغ' } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail(`${field} مطلوب`);
    return null;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) fail(`${field} لازم يكون رقم`);
  if (n < min || n > max) fail(`${field} خارج النطاق المسموح`);
  return Math.round(n * 100) / 100;
}

// اختيار من قايمة / one of a fixed list
function oneOf(value, allowed, { required = false, field = 'القيمة' } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail(`${field} مطلوب`);
    return null;
  }
  const v = String(value);
  if (!allowed.includes(v)) fail(`${field} غير صحيح`);
  return v;
}

// موبايل مصري / Egyptian mobile number (accepts spaces and dashes)
function phone(value, { required = true, field = 'الموبايل' } = {}) {
  const raw = str(value, { required, max: 30, field });
  if (!raw) return null;
  const digits = raw.replace(/[^\d]/g, '');
  let normal = digits;
  if (normal.startsWith('0020')) normal = normal.slice(4);
  else if (normal.startsWith('20') && normal.length === 12) normal = normal.slice(2);
  if (!/^01[0125]\d{8}$/.test(normal)) fail(`${field} غير صحيح (مثال: 01012345678)`);
  return normal;
}

// باركود / barcode (digits only, 4-32 chars)
function barcode(value, { required = false, field = 'الباركود' } = {}) {
  const raw = str(value, { required, max: 32, field });
  if (!raw) return null;
  const clean = raw.replace(/\s/g, '');
  if (!/^[0-9A-Za-z._-]{4,32}$/.test(clean)) fail(`${field} غير صحيح`);
  return clean;
}

// كود قسم/كود ثابت / slug
function slug(value, { required = false, field = 'الكود' } = {}) {
  const raw = str(value, { required, max: 40, field });
  if (!raw) return null;
  if (!/^[a-z0-9-]+$/.test(raw)) fail(`${field} لازم حروف إنجليزية صغيرة وأرقام وشرطات`);
  return raw;
}

function bool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

module.exports = { ValidationError, fail, str, int, money, oneOf, phone, barcode, slug, bool };
