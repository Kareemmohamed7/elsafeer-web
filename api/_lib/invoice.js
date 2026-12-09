'use strict';
// ============================================================================
// طباعة الفاتورة / printable invoice
// ----------------------------------------------------------------------------
// صفحة HTML جاهزة للطباعة: مقاس A4 أو رول حراري 80 مم.
// بتتبني على السيرفر عشان تطلع بنفس الشكل من أي جهاز.
// A print-ready HTML page in A4 or 80mm thermal format, built on the server
// so it looks the same from any device.
// ============================================================================

const STATUS_LABELS = {
  whatsapp: 'مستني تأكيد واتساب',
  pending: 'جديد',
  confirmed: 'مؤكد',
  preparing: 'جاري التجهيز',
  out_for_delivery: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
  payment_review: 'مراجعة دفع',
};

function esc(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function money(n) {
  return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// بناء صفحة الفاتورة / build the invoice page
function invoiceHtml(order, settings = {}, format = 'a4') {
  const store = {
    name: settings['public.store_name'] || 'السفير',
    phone: settings['public.phone'] || '',
    address: settings['public.address'] || '',
  };
  const thermal = format === 'thermal';
  const rows = order.items.map((item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${esc(item.name)}${item.size ? ` <span class="muted">(${esc(item.size)})</span>` : ''}</td>
        <td class="num">${esc(item.qty)}</td>
        <td class="num">${money(item.price)}</td>
        <td class="num">${money(item.lineTotal)}</td>
      </tr>`).join('');

  const events = (order.events || []).map((e) => `
      <li><span>${esc(STATUS_LABELS[e.to] || e.to || e.type)}</span> <span class="muted">${esc(formatDate(e.at))}</span></li>`).join('');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>فاتورة ${esc(order.orderNo)}</title>
<style>
  /* ستايل الفاتورة / invoice styling */
  * { box-sizing: border-box; }
  body { font-family: "Cairo", "Tahoma", Arial, sans-serif; margin: 0; padding: ${thermal ? '6px' : '24px'}; color: #14231f; background: #fff; font-size: ${thermal ? '12px' : '14px'}; }
  .sheet { max-width: ${thermal ? '80mm' : '820px'}; margin: 0 auto; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid #0B5D4F; padding-bottom: 10px; margin-bottom: 14px; }
  .brand { font-size: ${thermal ? '18px' : '26px'}; font-weight: 800; color: #0B5D4F; }
  .muted { color: #6b7a76; }
  .meta { text-align: left; font-size: ${thermal ? '11px' : '13px'}; }
  .grid { display: grid; grid-template-columns: ${thermal ? '1fr' : '1fr 1fr'}; gap: 10px; margin-bottom: 14px; }
  .box { border: 1px solid #d8e2df; border-radius: 8px; padding: 10px; }
  .box h3 { margin: 0 0 6px; font-size: ${thermal ? '12px' : '14px'}; color: #0B5D4F; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  th, td { padding: ${thermal ? '3px 2px' : '8px 6px'}; border-bottom: 1px solid #e6ecea; text-align: right; font-size: ${thermal ? '11px' : '13px'}; }
  th { background: #f4f8f7; }
  .num { text-align: left; white-space: nowrap; }
  .totals { margin-right: auto; width: ${thermal ? '100%' : '320px'}; }
  .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
  .totals .grand { border-top: 2px solid #0B5D4F; font-weight: 800; font-size: ${thermal ? '14px' : '16px'}; margin-top: 4px; padding-top: 6px; }
  ul.timeline { list-style: none; padding: 0; margin: 0; }
  ul.timeline li { display: flex; justify-content: space-between; padding: 2px 0; font-size: ${thermal ? '10px' : '12px'}; }
  .toolbar { display: flex; gap: 8px; margin-bottom: 12px; }
  .toolbar button { font-family: inherit; font-size: 13px; padding: 8px 14px; border-radius: 8px; border: 1px solid #0B5D4F; background: #0B5D4F; color: #fff; cursor: pointer; }
  .toolbar button.ghost { background: #fff; color: #0B5D4F; }
  @media print { .toolbar { display: none; } body { padding: 0; } }
  @page { size: ${thermal ? '80mm auto' : 'A4'}; margin: ${thermal ? '3mm' : '12mm'}; }
</style>
</head>
<body>
<div class="sheet">
  <div class="toolbar">
    <button onclick="window.print()">طباعة</button>
    <button class="ghost" onclick="location.search='?format=${thermal ? 'a4' : 'thermal'}'">${thermal ? 'فاتورة A4' : 'فاتورة حرارية 80 مم'}</button>
  </div>
  <header>
    <div>
      <div class="brand">${esc(store.name)}</div>
      <div class="muted">${esc(store.address)}</div>
      <div class="muted">${esc(store.phone)}</div>
    </div>
    <div class="meta">
      <div><strong>فاتورة رقم</strong> ${esc(order.orderNo)}</div>
      <div>${esc(formatDate(order.createdAt))}</div>
      <div>الحالة: ${esc(STATUS_LABELS[order.status] || order.status)}</div>
      <div>الدفع: ${order.payment === 'instapay' ? 'إنستاباي' : 'كاش عند الاستلام'}</div>
    </div>
  </header>

  <div class="grid">
    <div class="box">
      <h3>العميل</h3>
      <div>${esc(order.name)}</div>
      <div class="muted">${esc(order.phone)}</div>
    </div>
    <div class="box">
      <h3>التوصيل</h3>
      <div>${order.deliveryMethod === 'pickup' ? 'استلام من الفرع' : esc(order.address)}</div>
      <div class="muted">${esc(order.area || '')} ${order.branch ? '· ' + esc(order.branch) : ''}</div>
      ${order.driver ? `<div class="muted">المندوب: ${esc(order.driver)} ${order.driverPhone ? '· ' + esc(order.driverPhone) : ''}</div>` : ''}
    </div>
  </div>

  <table>
    <thead>
      <tr><th>#</th><th>الصنف</th><th class="num">كمية</th><th class="num">سعر</th><th class="num">إجمالي</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="totals">
    <div><span>المجموع</span><span>${money(order.subtotal)} ج.م</span></div>
    ${order.discount ? `<div><span>الخصم${order.coupon ? ' (' + esc(order.coupon) + ')' : ''}</span><span>- ${money(order.discount)} ج.م</span></div>` : ''}
    <div><span>التوصيل</span><span>${money(order.fee)} ج.م</span></div>
    <div class="grand"><span>الإجمالي</span><span>${money(order.total)} ج.م</span></div>
  </div>

  ${events ? `<div class="box" style="margin-top:14px"><h3>سجل الطلب</h3><ul class="timeline">${events}</ul></div>` : ''}
</div>
</body>
</html>`;
}

module.exports = { invoiceHtml, STATUS_LABELS };
