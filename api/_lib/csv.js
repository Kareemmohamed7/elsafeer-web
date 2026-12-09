'use strict';
// ============================================================================
// استيراد وتصدير CSV / CSV import and export
// ----------------------------------------------------------------------------
// ملفات CSV بتتفتح في إكسل عادي، فبنستخدمها لاستيراد المنتجات وتصديرها.
// بنتعامل مع علامات التنصيص والفواصل اللي جوه النص، وبنضيف BOM عشان العربي
// يظهر صح في إكسل.
// CSV opens directly in Excel, so it is used for product import/export.
// ============================================================================

// تحويل نص CSV لصفوف / parse CSV text into rows of cells
function parseCsv(text) {
  const input = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') { cell += '"'; i += 1; } else { inQuotes = false; }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') { inQuotes = true; continue; }
    if (char === ',') { row.push(cell); cell = ''; continue; }
    if (char === '\r') continue;
    if (char === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += char;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  // شيل الصفوف الفاضية / drop empty rows
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

// تهيئة خلية للكتابة / escape one cell for output
function escapeCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

// بناء ملف CSV / build CSV text (with BOM so Excel shows Arabic correctly)
function toCsv(header, rows) {
  const lines = [header.map(escapeCell).join(',')];
  for (const row of rows) lines.push(row.map(escapeCell).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

module.exports = { parseCsv, toCsv };
