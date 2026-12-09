'use strict';
// ============================================================================
// البحث العربي الذكي / Smart Arabic search
// ----------------------------------------------------------------------------
// المستخدم ممكن يكتب "اريال" بدل "أريال" أو "منظف" بدل "منظّف".
// الدالة دي بتطبّع النص: بتشيل التشكيل والهمزات والعلامات وبتوحّد الحروف،
// وبنخزن نفس الشكل في العمود search_norm وقت الحفظ، فالكتابة الغلط بتلاقي المنتج.
// This normalises Arabic text (removes diacritics, unifies alef/ya/ta-marbuta,
// drops tatweel and punctuation) so "اريال" matches "أريال".
// ============================================================================

const DIACRITICS = /[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g; // تشكيل وتطويل / diacritics + tatweel
const PUNCT = /[^\p{L}\p{N}\s]/gu;                              // أي علامة مش حرف أو رقم / punctuation

function normalizeArabic(value) {
  return String(value == null ? '' : value)
    .toLowerCase()
    .replace(DIACRITICS, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627') // أ إ آ ٱ -> ا
    .replace(/\u0629/g, '\u0647')                     // ة -> ه
    .replace(/\u0649/g, '\u064A')                     // ى -> ي
    .replace(/[\u0624]/g, '\u0648')                   // ؤ -> و
    .replace(/[\u0626]/g, '\u064A')                   // ئ -> ي
    .replace(PUNCT, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = { normalizeArabic };
