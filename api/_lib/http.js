'use strict';
// ============================================================================
// أدوات الردود والحماية / HTTP helpers and security headers
// ----------------------------------------------------------------------------
// هنا كل حاجة بتتعلق بالطلب نفسه: قراءة الجسم، رؤوس الأمان، شكل الأخطاء،
// والتأكد إن أي طلب كتابة جاي من نفس الموقع (حماية من CSRF).
// Everything about the request itself: body parsing, security headers,
// error shape, and the same-origin check that blocks CSRF.
// ============================================================================

const MAX_BODY_BYTES = 512 * 1024; // أقصى حجم للطلب 512 كيلو / request body limit

// رؤوس أمان على كل رد / security headers on every response
function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  // الـAPI بيرجع JSON بس، فمفيش داعي لأي صلاحيات سكربت / JSON only, no script permissions needed
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
}

// رد JSON / send a JSON response
function sendJson(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  res.end(payload);
}

// رد HTML (لطباعة الفاتورة) / send HTML (used by the printable invoice)
function sendHtml(res, status, html, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'");
  for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  res.end(html);
}

// رد ملف للتحميل / send a downloadable file
function sendFile(res, status, filename, contentType, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

// خطأ موحّد / one consistent error shape
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// قراءة جسم الطلب كـ JSON مع حد أقصى للحجم
// read the request body as JSON with a hard size limit
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const type = String(req.headers['content-type'] || '');
    if (!type.toLowerCase().includes('application/json')) {
      reject(new HttpError(415, 'unsupported_media_type', 'لازم يكون الطلب JSON'));
      return;
    }
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'payload_too_large', 'الطلب أكبر من المسموح'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('error', () => reject(new HttpError(400, 'bad_request', 'مقدرناش نقرأ الطلب')));
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return reject(new HttpError(400, 'bad_request', 'شكل البيانات غير صحيح'));
        }
        resolve(parsed);
      } catch (_) {
        reject(new HttpError(400, 'bad_request', 'JSON غير صحيح'));
      }
    });
  });
}

// قراءة جسم نصي (استيراد CSV) / read a plain-text body (CSV import)
function readTextBody(req, maxBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new HttpError(413, 'payload_too_large', 'الملف أكبر من المسموح'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('error', () => reject(new HttpError(400, 'bad_request', 'مقدرناش نقرأ الملف')));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

// IP الطالب / caller IP (Vercel بيحطها في الرأس ده)
function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length) return forwarded.split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || '';
}

// التأكد إن طلبات الكتابة جاية من نفس الموقع / same-origin check for writes
// لو الطلب جاي من موقع تاني، المتصفح بيبعت Origin مختلف فبنرفضه (حماية CSRF).
function assertSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return; // طلبات السيرفر مش بتاعت متصفح / non-browser callers have no Origin
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  let originHost = '';
  try { originHost = new URL(origin).host; } catch (_) { originHost = ''; }
  if (!originHost || originHost !== host) {
    throw new HttpError(403, 'bad_origin', 'الطلب جاي من مصدر غير مسموح');
  }
}

// قراءة كوكيز الطلب / parse cookies
function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx < 0) return;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  });
  return out;
}

// بناء كوكي آمن / build a secure cookie
function buildCookie(name, value, { maxAge, httpOnly = true, secure = true, sameSite = 'Lax', path = '/' } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];
  if (httpOnly) parts.push('HttpOnly');
  if (secure) parts.push('Secure');
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  return parts.join('; ');
}

module.exports = {
  securityHeaders, sendJson, sendHtml, sendFile, HttpError,
  readJsonBody, readTextBody, clientIp, assertSameOrigin, parseCookies, buildCookie,
};
