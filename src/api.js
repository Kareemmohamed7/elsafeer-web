// ============================================================================
// عميل الـAPI / API client
// ----------------------------------------------------------------------------
// كل اتصال بين الواجهة والسيرفر بيمر من هنا: بيجيب البيانات، بيبعت الطلبات،
// وبيتعامل مع الأخطاء برسالة عربية واحدة واضحة.
// Every call between the storefront and the server goes through here: it fetches
// data, submits orders, and turns errors into one clear Arabic message.
// ============================================================================

const BASE = '/api';

// طلب عام / one request helper
async function request(path, { method = 'GET', body, raw = false } = {}) {
  const options = {
    method,
    credentials: 'same-origin', // الكوكي بيتبعت مع الطلب / send the session cookie
    headers: {},
  };
  if (body !== undefined && !raw) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  if (raw) {
    options.headers['Content-Type'] = 'text/csv; charset=utf-8';
    options.body = body;
  }

  let response;
  try {
    response = await fetch(`${BASE}/${path}`, options);
  } catch (_) {
    throw new Error('مفيش اتصال بالسيرفر، اتأكد من النت وجرب تاني');
  }

  const type = response.headers.get('content-type') || '';
  if (!response.ok) {
    let message = 'حصل خطأ، جرب تاني';
    if (type.includes('application/json')) {
      const data = await response.json().catch(() => ({}));
      message = data.message || message;
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  if (type.includes('application/json')) return response.json();
  return response.text();
}

// بيانات المتجر: المنتجات والأقسام والمناطق والفروع والإعدادات
export const getCatalog = (params = {}) => {
  const query = new URLSearchParams();
  if (params.branch) query.set('branch', params.branch);
  if (params.q) query.set('q', params.q);
  if (params.cat) query.set('cat', params.cat);
  if (params.sort) query.set('sort', params.sort);
  const suffix = query.toString() ? `?${query}` : '';
  return request(`catalog${suffix}`);
};

export const getProduct = (id, branch) =>
  request(`products/${id}${branch ? `?branch=${branch}` : ''}`);

export const sendReview = (payload) => request('reviews', { method: 'POST', body: payload });

export const createOrder = (payload) => request('orders', { method: 'POST', body: payload });

export const trackOrder = (orderNo, phone) =>
  request(`track?order=${encodeURIComponent(orderNo)}&phone=${encodeURIComponent(phone)}`);

// حساب العميل / customer account
export const customerRegister = (payload) => request('customer/register', { method: 'POST', body: payload });
export const customerLogin = (payload) => request('customer/login', { method: 'POST', body: payload });
export const customerLogout = () => request('customer/logout', { method: 'POST', body: {} });
export const customerMe = () => request('customer/me');
export const customerCancel = (id) => request(`customer/orders/${id}/cancel`, { method: 'POST', body: {} });

// لوحة التحكم / admin
export const adminLogin = (payload) => request('admin/login', { method: 'POST', body: payload });
export const adminLoginTotp = (payload) => request('admin/login/totp', { method: 'POST', body: payload });
export const adminLogout = () => request('admin/logout', { method: 'POST', body: {} });
export const adminMe = () => request('admin/me');
export const adminTotpSetup = () => request('admin/2fa/setup', { method: 'POST', body: {} });
export const adminTotpEnable = (code) => request('admin/2fa/enable', { method: 'POST', body: { code } });

export const adminStats = (days = 30) => request(`admin/stats?days=${days}`);
export const adminOrders = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value) query.set(key, value); });
  return request(`admin/orders${query.toString() ? `?${query}` : ''}`);
};
export const adminOrder = (id) => request(`admin/orders/${id}`);
export const adminUpdateOrder = (id, payload) => request(`admin/orders/${id}`, { method: 'PATCH', body: payload });
export const adminProducts = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value) query.set(key, value); });
  return request(`admin/products${query.toString() ? `?${query}` : ''}`);
};
export const adminCreateProduct = (payload) => request('admin/products', { method: 'POST', body: payload });
export const adminDeleteProduct = (id) => request(`admin/products/${id}`, { method: 'DELETE' });
export const adminSetStock = (payload) => request('admin/stock', { method: 'PATCH', body: payload });
export const adminReviews = (status = 'pending') => request(`admin/reviews?status=${status}`);
export const adminModerateReview = (id, status) => request(`admin/reviews/${id}`, { method: 'PATCH', body: { status } });
export const adminDrivers = () => request('admin/drivers');
export const adminAreas = () => request('admin/areas');
export const adminSettings = () => request('admin/settings');

// تنزيل ملف CSV / download a CSV file
export async function downloadCsv(path, filename) {
  const response = await fetch(`${BASE}/${path}`, { credentials: 'same-origin' });
  if (!response.ok) throw new Error('مقدرناش ننزّل الملف');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const importProductsCsv = (text) => request('admin/import/products', { method: 'POST', body: text, raw: true });
