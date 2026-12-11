'use strict';
// ============================================================================
// بوابة الـAPI / API entry point
// ----------------------------------------------------------------------------
// Vercel بيشغّل الملف ده لكل مسار تحت /api.
// هنا بنقرأ الطلب، بنحدد المسار المناسب، وبنبعت الرد بالشكل الصح.
// This single serverless function serves every /api route: it parses the
// request, matches a route, and sends the response.
// ============================================================================

const {
  securityHeaders, sendJson, sendHtml, sendFile, HttpError,
  readJsonBody, readTextBody, clientIp, assertSameOrigin,
} = require('./_lib/http');
const { ValidationError } = require('./_lib/validate');
const auth = require('./_lib/auth');
const publicRoutes = require('./_lib/routes-public');
const adminRoutes = require('./_lib/routes-admin');

// ---------------------------------------------------------------------------
// جدول المسارات / the route table
// كل سطر: [الطريقة، المسار، الدالة]
// ---------------------------------------------------------------------------
const ROUTES = [
  ['GET', 'health', publicRoutes.health],
  ['GET', 'catalog', publicRoutes.getCatalog],
  ['GET', 'products/:id', publicRoutes.getProduct],
  ['POST', 'reviews', publicRoutes.postReview],
  ['POST', 'orders', publicRoutes.postOrder],
  ['GET', 'track', publicRoutes.trackOrder],

  ['POST', 'customer/register', publicRoutes.customerRegister],
  ['POST', 'customer/login', publicRoutes.customerLogin],
  ['POST', 'customer/logout', publicRoutes.customerLogout || ((ctx) => logoutCustomer(ctx))],
  ['GET', 'customer/me', publicRoutes.customerMe],
  ['POST', 'customer/orders/:id/cancel', publicRoutes.customerCancelOrder],
  ['POST', 'customer/addresses', publicRoutes.customerAddAddress],
  ['DELETE', 'customer/addresses/:id', publicRoutes.customerDeleteAddress],

  ['POST', 'admin/login', adminRoutes.login],
  ['POST', 'admin/login/totp', adminRoutes.loginTotp],
  ['POST', 'admin/logout', adminRoutes.logout],
  ['GET', 'admin/me', adminRoutes.me],
  ['POST', 'admin/2fa/setup', adminRoutes.totpSetup],
  ['POST', 'admin/2fa/enable', adminRoutes.totpEnable],
  ['POST', 'admin/2fa/disable', adminRoutes.totpDisable],

  ['GET', 'admin/stats', adminRoutes.stats],
  ['GET', 'admin/orders', adminRoutes.listOrders],
  ['GET', 'admin/orders/:id', adminRoutes.getOrderDetail],
  ['PATCH', 'admin/orders/:id', adminRoutes.patchOrder],
  ['GET', 'admin/orders/:id/invoice', adminRoutes.orderInvoice],

  ['GET', 'admin/products', adminRoutes.listProducts],
  ['POST', 'admin/products', adminRoutes.createProduct],
  ['PATCH', 'admin/products/:id', adminRoutes.patchProduct],
  ['DELETE', 'admin/products/:id', adminRoutes.deleteProduct],
  ['POST', 'admin/products/:id/variants', adminRoutes.addVariant],
  ['PATCH', 'admin/variants/:id', adminRoutes.patchVariant],
  ['PATCH', 'admin/stock', adminRoutes.setStock],
  ['GET', 'admin/stock/alerts', adminRoutes.stockAlerts],

  ['GET', 'admin/reviews', adminRoutes.listReviewsAdmin],
  ['PATCH', 'admin/reviews/:id', adminRoutes.patchReview],

  ['GET', 'admin/drivers', adminRoutes.listDrivers],
  ['POST', 'admin/drivers', adminRoutes.createDriver],
  ['PATCH', 'admin/drivers/:id', adminRoutes.patchDriver],

  ['GET', 'admin/areas', adminRoutes.listAreasAdmin],
  ['PATCH', 'admin/areas/:id', adminRoutes.patchArea],

  ['GET', 'admin/settings', adminRoutes.getSettings],
  ['PUT', 'admin/settings', adminRoutes.putSettings],

  ['GET', 'admin/users', adminRoutes.listUsers],
  ['POST', 'admin/users', adminRoutes.createUser],
  ['PATCH', 'admin/users/:id', adminRoutes.patchUser],

  ['GET', 'admin/export/products.csv', adminRoutes.exportProducts],
  ['GET', 'admin/export/orders.csv', adminRoutes.exportOrders],
  ['POST', 'admin/import/products', adminRoutes.importProducts],
];

// مسار الـCSV فيه نقطة، فبنطابقه كنص عادي / CSV paths contain a dot, match literally
function matchPath(pattern, path) {
  if (pattern === path) return {};
  const patternParts = pattern.split('/');
  const pathParts = path.split('/');
  if (patternParts.length !== pathParts.length) return null;
  const params = {};
  for (let i = 0; i < patternParts.length; i += 1) {
    const part = patternParts[i];
    if (part.startsWith(':')) {
      if (!pathParts[i]) return null;
      params[part.slice(1)] = decodeURIComponent(pathParts[i]);
    } else if (part !== pathParts[i]) {
      return null;
    }
  }
  return params;
}

// تسجيل الخروج للعميل / customer logout (بيمسح الجلسة)
async function logoutCustomer({ req }) {
  const cookie = await auth.destroySession(req);
  return { status: 200, body: { ok: true }, cookies: [cookie] };
}

// ---------------------------------------------------------------------------
// المعالج الرئيسي / main handler
// ---------------------------------------------------------------------------
async function handler(req, res) {
  securityHeaders(res);

  try {
    // مسار الطلب من غير /api / the route path without the /api prefix
    // Vercel بيحول كل /api/* لـ /api/gateway?__p=المسار، فبنقرأ المسار من __p لو موجود.
    // Vercel rewrites every /api/* to /api/gateway?__p=<path>, so read it from there.
    const fullUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const forwardedPath = fullUrl.searchParams.get('__p');
    const path = String(forwardedPath || fullUrl.pathname.replace(/^\/api\/?/, '')).replace(/\/+$/, '');

    if (!path) {
      sendJson(res, 200, { ok: true, service: 'EL SAFEER API', version: '1.0.0' });
      return;
    }

    // بنلاقي أول مسار مطابق / find the first matching route
    let matched = null;
    for (const [method, pattern, fn] of ROUTES) {
      if (method !== req.method) continue;
      const params = matchPath(pattern, path);
      if (params) { matched = { fn, params }; break; }
    }

    if (!matched) {
      // لو المسار موجود بطريقة تانية، بنرد 405 بدل 404
      const allowed = ROUTES.filter(([, pattern]) => matchPath(pattern, path)).map(([method]) => method);
      if (allowed.length) {
        sendJson(res, 405, { error: 'method_not_allowed', message: 'الطريقة دي مش مدعومة', allowed });
        return;
      }
      sendJson(res, 404, { error: 'not_found', message: 'المسار مش موجود' });
      return;
    }

    const isWrite = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
    if (isWrite) assertSameOrigin(req);

    // جسم الطلب: JSON للـAPI، ونص عادي لاستيراد CSV
    let body = {};
    if (isWrite && req.method !== 'DELETE') {
      if (path === 'admin/import/products') {
        body = { text: await readTextBody(req) };
      } else {
        body = await readJsonBody(req);
      }
    }

    const session = await auth.getSession(req);

    // الأدمن لازم يخلّص تفعيل 2FA قبل أي شغل تاني في اللوحة، وحساب المالك مستثنى
    // admins must finish 2FA setup before any other admin route; the owner is exempt
    const TOTP_ALLOWED = ['admin/2fa/setup', 'admin/2fa/enable', 'admin/me', 'admin/logout'];
    if (path.startsWith('admin/') && !TOTP_ALLOWED.includes(path)
        && session && session.actorType === 'user' && session.role === 'admin'
        && !session.totpEnabled) {
      sendJson(res, 403, { error: 'totp_setup_required', message: 'فعّل الـ2FA الأول' });
      return;
    }

    const result = await matched.fn({
      req, res, params: matched.params, body, session,
      url: fullUrl, ip: clientIp(req),
    });

    if (result.cookies) {
      res.setHeader('Set-Cookie', result.cookies);
    }
    if (result.html !== undefined) {
      sendHtml(res, result.status || 200, result.html);
      return;
    }
    if (result.file) {
      sendFile(res, result.status || 200, result.file.name, result.file.type, result.file.body);
      return;
    }
    sendJson(res, result.status || 200, result.body === undefined ? { ok: true } : result.body);
  } catch (err) {
    // أخطاء معروفة (مدخلات غلط أو صلاحيات) بترجع رسالة واضحة
    if (err instanceof ValidationError || err instanceof HttpError) {
      const status = err.status || 400;
      sendJson(res, status, { error: err.code || 'error', message: err.message });
      return;
    }
    // أي خطأ تاني: بنسجله وبنسيب رسالة عامة للعميل (من غير تفاصيل داخلية)
    console.error('[api] unexpected error:', err && err.stack ? err.stack : err);
    sendJson(res, 500, { error: 'server_error', message: 'حصل خطأ في السيرفر، جرب تاني' });
  }
}

module.exports = handler;
module.exports.handler = handler;
